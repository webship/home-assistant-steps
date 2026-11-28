#!/usr/bin/env node
'use strict';

// The first run of a test site, and its check before each run, through Home Assistant's own ways in: its onboarding
// API (the owner, the core config, analytics, the integration step), its login flow, its REST API and its WebSocket
// API, the calls its own pages make. For this pack's own test sites (.github/scripts/build-site.sh).
//
//   node .github/scripts/first-run.js <the site's address> onboard|ready
//
//   onboard  the onboarding, when the site has not had it: the owner (HA_ADMIN_USER, default admin; HA_ADMIN_PASSWORD,
//            required, never printed), the core config, analytics left off, the integration step.
//   ready    signed in through the login flow: waits for the demo's devices, then removes what a run left behind
//            (helpers and automations named "Webship test …", their notifications, and "Login attempt failed").
//
// Node.js 24's own fetch and WebSocket; nothing else.

const base = (process.argv[2] || '').replace(/\/+$/, '');
const what = process.argv[3];
const username = process.env.HA_ADMIN_USER || 'admin';
const password = process.env.HA_ADMIN_PASSWORD;
if (!base || !password || !['onboard', 'ready'].includes(what)) {
  console.error('Usage: HA_ADMIN_PASSWORD=… node .github/scripts/first-run.js <the site\'s address> onboard|ready');
  process.exit(2);
}
const client = `${base}/`;
const say = (m) => console.log(m);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const TEST = /^Webship test\b/;

async function call(method, path, { body, token, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let data;
  if (body !== undefined) {
    if (form) { headers['Content-Type'] = 'application/x-www-form-urlencoded'; data = new URLSearchParams(body).toString(); }
    else { headers['Content-Type'] = 'application/json'; data = JSON.stringify(body); }
  }
  const res = await fetch(base + path, { method, headers, body: data });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  if (res.status >= 400) throw new Error(`${method} ${path} answered ${res.status}: ${text.slice(0, 160)}`);
  return json;
}

async function tokenFrom(code) {
  const tok = await call('POST', '/auth/token', { body: { grant_type: 'authorization_code', code, client_id: client }, form: true });
  return tok.access_token;
}

async function onboard() {
  // Once the onboarding is done, the app stops serving it (404).
  const res = await fetch(`${base}/api/onboarding`);
  if (res.status === 404) return say('The site is onboarded already.');
  const steps = await res.json();
  const done = (step) => (steps.find((s) => s.step === step) || {}).done;
  if (done('user')) return say('The site is onboarded already.');
  const user = await call('POST', '/api/onboarding/users', { body: { client_id: client, name: 'Webship admin', username, password, language: 'en' } });
  const token = await tokenFrom(user.auth_code);
  say(`The owner "${username}" is made.`);
  if (!done('core_config')) await call('POST', '/api/onboarding/core_config', { body: {}, token });
  if (!done('analytics')) await call('POST', '/api/onboarding/analytics', { body: {}, token });
  if (!done('integration')) await call('POST', '/api/onboarding/integration', { body: { client_id: client, redirect_uri: `${client}?auth_callback=1` }, token });
  say('The onboarding is done: the core config as detected, analytics off.');
}

async function signIn() {
  const flow = await call('POST', '/auth/login_flow', { body: { client_id: client, handler: ['homeassistant', null], redirect_uri: client } });
  const res = await call('POST', `/auth/login_flow/${flow.flow_id}`, { body: { username, password, client_id: client } });
  if (res.type !== 'create_entry') throw new Error(`"${username}" did not sign in: ${JSON.stringify(res.errors || res.type)}`);
  return tokenFrom(res.result);
}

// One WebSocket command and its result.
function ws(token, command) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`${base.replace(/^http/, 'ws')}/api/websocket`);
    const timer = setTimeout(() => { socket.close(); reject(new Error(`${command.type}: no answer in 20 s`)); }, 20000);
    socket.onmessage = (event) => {
      const m = JSON.parse(event.data);
      if (m.type === 'auth_required') socket.send(JSON.stringify({ type: 'auth', access_token: token }));
      else if (m.type === 'auth_ok') socket.send(JSON.stringify({ id: 1, ...command }));
      else if (m.type === 'auth_invalid') { clearTimeout(timer); socket.close(); reject(new Error('The WebSocket refused the token.')); }
      else if (m.id === 1) {
        clearTimeout(timer); socket.close();
        if (m.success) resolve(m.result); else reject(new Error(`${command.type}: ${JSON.stringify(m.error)}`));
      }
    };
    socket.onerror = () => { clearTimeout(timer); reject(new Error('The WebSocket did not connect.')); };
  });
}

async function ready() {
  const token = await signIn();
  let states = [];
  for (let i = 0; i < 60; i += 1) {
    states = await call('GET', '/api/states', { token });
    if (states.some((s) => s.entity_id === 'light.bed_light')) break;
    await sleep(2000);
  }
  if (!states.some((s) => s.entity_id === 'light.bed_light')) throw new Error('The demo\'s devices did not come in 120 s.');
  say(`The demo's devices are there: ${states.length} entities.`);
  // What a run left behind, when a scenario stopped before it removed its own.
  for (const helper of await ws(token, { type: 'input_boolean/list' })) {
    if (!TEST.test(helper.name || '')) continue;
    await ws(token, { type: 'input_boolean/delete', input_boolean_id: helper.id });
    say(`Removed the helper "${helper.name}" a run left.`);
  }
  for (const s of states.filter((x) => x.entity_id.startsWith('automation.') && TEST.test(x.attributes.friendly_name || ''))) {
    if (s.attributes.id) await call('DELETE', `/api/config/automation/config/${s.attributes.id}`, { token });
    say(`Removed the automation "${s.attributes.friendly_name}" a run left.`);
  }
  const notes = await ws(token, { type: 'persistent_notification/get' });
  for (const n of notes) {
    if (!TEST.test(n.title || '') && !TEST.test(n.message || '') && n.title !== 'Login attempt failed') continue;
    await call('POST', '/api/services/persistent_notification/dismiss', { body: { notification_id: n.notification_id }, token });
    say(`Dismissed the notification "${n.title || n.message}".`);
  }
}

(what === 'onboard' ? onboard() : ready()).then(() => process.exit(0), (e) => {
  console.error(`The site's first run stopped: ${e.message}`);
  process.exit(1);
});
