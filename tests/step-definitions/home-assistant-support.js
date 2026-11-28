'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions. It holds the plumbing the steps use and that a project can
// require for its own steps: how a device, its details, a question, the sidebar, the notifications and a tile are
// found the way a person reads them, how the app's own APIs are asked, and how the steps wait for what the app shows.
//
// Home Assistant draws every page in the browser from what its server sends over a WebSocket, inside web components
// with open shadow DOM. Playwright's role, label and text locators reach inside them at page level; a role looked for
// inside another role can miss, the inner one sitting in another shadow tree (a dialog's content). So the steps scope
// by the component's own element: ha-more-info-dialog (a device's details), dialog-box (a question of the app),
// dialog-helper-detail (the helper dialog), notification-drawer, ha-sidebar, hui-tile-card (a tile).
//
// Two release lines are read, 2026.11 and 2026.5. They differ where noted:
//   - the sidebar: links ("Overview", …) and a button "N Notifications N" on 2026.11, list items on 2026.5; an entry is
//     found by its words inside ha-sidebar;
//   - the notifications drawer: a dialog on 2026.11, an aside on 2026.5; found as notification-drawer;
//   - a tile's toggle: "Toggle <name>" on 2026.11, an icon with no name on 2026.5; found as the tile's ha-tile-icon;
//   - the details of a device open by the address on 2026.11 (?more-info-entity-id=), not on 2026.5: the steps open
//     them with the event every card and list of the app fires (hass-more-info), on both;
//   - the profile opens /profile/dashboard on 2026.11, /profile/general on 2026.5: the steps open /profile.
//
// Everything builds on webship-js's own helpers (`failure`), so the steps fail the way the core webship-js steps do.

const webship = require('webship-js/tests/step-definitions/webship');

// What to check when a step fails, by what the failure is about: every failure of this pack carries a hint, its own
// when the step gives one, else the one of its subject.
const HINTS = [
  [/notification/, 'the notifications open from the sidebar ("Notifications"); each one shows its title, its message and a Dismiss button. A refused sign-in leaves "Login attempt failed" there.'],
  [/activity/, 'the activity (/logbook, "Activity" in the sidebar) lists each change by its words: the device\'s name, what it changed to, and what changed it ("By automation: …"); its times follow the browser\'s time zone.'],
  [/automation/, 'automations are listed in Settings, Automations & scenes (/config/automation/dashboard) by their name (the alias); "Last triggered" says when one last ran.'],
  [/helper/, 'helpers are listed in Settings, Devices & services, Helpers (/config/helpers) by their name; a toggle helper is an input_boolean.'],
  [/API|service|entity "/, 'the REST API answers at /api/ with a token (Authorization: Bearer): sign in to it first; an entity is named by its id ("light.bed_light"), a service by its domain and name ("light.turn_on").'],
  [/sign|account|sidebar/, 'the account is named by its handle in worldParameters.users of cucumber.js, its password from the environment (HA_ADMIN_PASSWORD); signed in, the app shows its sidebar.'],
  [/tile|summary/, 'the overview (/home) groups the devices in summaries ("Lights 5 on" …); a summary\'s page shows a tile per device: "<name> <state>", and its icon toggles it.'],
  [/details|device|"[^"]*" (is|was|should)/, 'a device is named by its name (its friendly name, as its tile and its details show it); its details (more-info) show its state and its controls.'],
];

function failure(page, message, details) {
  const info = { ...(details || {}) };
  if (!info.hint) {
    const found = HINTS.find(([re]) => re.test(message));
    info.hint = found ? found[1] : 'names are read the way a person reads them: check the spelling, and that the page shows it.';
  }
  return webship.failure(page, message, info);
}

// The budgets of the waits (milliseconds): each is a ceiling, not a pause.
const WAIT = {
  page: 30000,     // a page of the app to show what it is for (it is drawn after its scripts and the WebSocket)
  state: 15000,    // a device to take the state it was asked for, or a list to show a change
  dialog: 10000,   // a dialog or a question to be shown or gone
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const esc = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const words = (text) => String(text || '').replace(/\s+/g, ' ').trim();

// Poll `read` until `ok` holds for what it returns, or the budget is spent: the last value either way.
async function until(read, ok, ms) {
  const end = Date.now() + ms;
  const once = () => Promise.resolve().then(read).catch(() => undefined);
  let value = await once();
  while (!ok(value) && Date.now() < end) {
    await sleep(200);
    value = await once();
  }
  return value;
}

// The page has finished what it was animating: a dialog opening, a view transition between pages (2026.5 starts one
// for a page while the one before it still runs). Animations that never end (a spinner) are not waited for. A budget,
// not a pause: a page that keeps moving is left after it.
async function settled(page, ms = 5000) {
  await page.waitForFunction(() => document.getAnimations().every((a) => {
    const timing = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : {};
    return a.playState !== 'running' || timing.iterations === Infinity;
  }), null, { timeout: ms, polling: 100 }).catch(() => {});
}

// A click on a control of a dialog, as a person makes it; when the control keeps moving under the pointer (the dialog
// drawn again while it opens, as 2026.5 does on a slow machine), the click goes to the control itself.
async function press(control) {
  await control.click({ timeout: 8000 }).catch(() => control.dispatchEvent('click'));
}

// The address of the app, and of a page of it, from the launch URL of the run.
function base(world) {
  return String((world.parameters && world.parameters.launchUrl) || '').replace(/\/+$/, '');
}
const url = (world, path) => base(world) + path;

// The account a scenario names, from worldParameters.users.
function account(world, handle) {
  const users = (world.parameters && world.parameters.users) || {};
  const user = users[handle];
  if (!user) {
    throw failure(world.page, `No account "${handle}" in worldParameters.users.`, {
      hint: `name an account of worldParameters.users in cucumber.js (${Object.keys(users).map((u) => `"${u}"`).join(', ') || 'none there'}).`,
    });
  }
  if (!user.password) {
    throw failure(world.page, `The account "${handle}" has no password.`, {
      hint: 'its password comes from the environment: set HA_ADMIN_PASSWORD (worldParameters.users of cucumber.js reads it).',
    });
  }
  return { username: user.username || handle, password: user.password };
}

// A sign-in through the app's login flow, as its sign-in page does it (POST /auth/login_flow, then /auth/token): the
// tokens the page keeps (hassTokens in its local storage), with what the app adds to them.
async function loginFlow(world, handle) {
  const who = account(world, handle);
  const request = world.page.request;
  const client = `${base(world)}/`;
  const post = async (path, options) => {
    const res = await request.post(url(world, path), options);
    const body = await res.json().catch(() => ({}));
    if (!res.ok()) throw failure(world.page, `The sign-in of "${handle}" was refused: ${path} answered ${res.status()}.`);
    return body;
  };
  const flow = await post('/auth/login_flow', { data: { client_id: client, handler: ['homeassistant', null], redirect_uri: `${client}?auth_callback=1` } });
  const step = await post(`/auth/login_flow/${flow.flow_id}`, { data: { username: who.username, password: who.password, client_id: client } });
  if (step.type !== 'create_entry') {
    const why = step.errors && step.errors.base;
    throw failure(world.page, `The account "${handle}" was not signed in${why ? ` (${why})` : ''}.`);
  }
  const tok = await post('/auth/token', { form: { grant_type: 'authorization_code', code: step.result, client_id: client } });
  return { ...tok, hassUrl: base(world), clientId: client, expires: Date.now() + tok.expires_in * 1000, ha_auth_provider: 'homeassistant' };
}

// Signed in, the app shows its sidebar; signed out, its sign-in page ("Welcome home!", its Log in button).
const sidebar = (page) => page.locator('ha-sidebar').first();
const logInButton = (page) => page.getByRole('button', { name: 'Log in', exact: true });

// Which of the two the page shows, waited for.
async function signedState(page, ms = WAIT.page) {
  return until(async () => {
    if (await sidebar(page).isVisible()) return 'in';
    if (await logInButton(page).isVisible()) return 'out';
    return '';
  }, Boolean, ms);
}

// The token of the page's own session, which the app keeps and renews in its local storage; or the one the API steps
// signed in with (world.haApi), when the page has none.
async function token(world) {
  const own = await world.page.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('hassTokens') || 'null') || {}).access_token || ''; } catch { return ''; }
  }).catch(() => '');
  if (own) return own;
  if (world.haApi && world.haApi.access_token) return world.haApi.access_token;
  throw failure(world.page, 'There is no token to ask the API with: sign in first.', {
    hint: 'sign in to the smart home (the page keeps its token) or to its API (a token for the steps of the API).',
  });
}

// A call of the app's REST API with a token; its answer as JSON (or text), and its status.
async function api(world, method, path, body) {
  const t = await token(world);
  const res = await world.page.request.fetch(url(world, path), {
    method,
    headers: { Authorization: `Bearer ${t}` },
    ...(body === undefined ? {} : { data: body }),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status(), json, text };
}

// An entity by the name a person reads (its friendly name), through the REST API: its id and its state. One of a
// domain when the step names it (light, switch, input_boolean, automation …).
async function entityNamed(world, name, domain) {
  const res = await api(world, 'GET', '/api/states');
  if (res.status !== 200) throw failure(world.page, `The app did not list its devices (${res.status}).`);
  const all = res.json.filter((s) => words(s.attributes && s.attributes.friendly_name) === words(name) && (!domain || s.entity_id.startsWith(`${domain}.`)));
  if (all.length === 1) return all[0];
  if (!all.length) {
    const near = res.json.map((s) => s.attributes && s.attributes.friendly_name).filter((n) => n && n.toLowerCase().includes(String(name).toLowerCase().split(' ')[0])).slice(0, 5);
    throw failure(world.page, `Expected a device named "${name}", but the app has none.`, {
      hint: near.length ? `names near it: ${near.map((n) => `"${n}"`).join(', ')}.` : undefined,
    });
  }
  throw failure(world.page, `"${name}" names ${all.length} devices (${all.map((s) => s.entity_id).join(', ')}): name one alone.`);
}

// The state of an entity by its id, through the REST API.
async function stateOf(world, entityId) {
  const res = await api(world, 'GET', `/api/states/${entityId}`);
  return res.status === 200 ? res.json : null;
}

// A device's details (more-info): opened with the event every card and list of the app fires (hass-more-info), the
// same on both lines; its dialog waited for, with the device's name in its banner. Its words are read from its
// accessibility tree: the dialog draws them in its shadow DOM, which an element's innerText leaves out.
const details = (page) => page.locator('ha-more-info-dialog');
async function detailsText(page) {
  const snap = await details(page).first().ariaSnapshot({ timeout: 2000 }).catch(() => '');
  return snap.split('\n').map((l) => words(l.replace(/^\s*-\s*/, '').replace(/^(paragraph|text|heading[^:]*|button|switch|slider)\s*:?\s*/, '').replace(/^"|"(\s*\[[^\]]*\])*:?$/g, ''))).filter(Boolean);
}
const detailsOpenFor = async (page, name) => (await detailsText(page)).includes(words(name));
async function openDetails(world, entity) {
  const page = world.page;
  if (!(await sidebar(page).isVisible())) await page.goto(url(world, '/home'));
  if ((await signedState(page)) !== 'in') throw failure(page, `Expected to be signed in to open the details of "${entity.attributes.friendly_name}", but the page shows the sign-in.`);
  await settled(page);
  await page.evaluate((entityId) => {
    document.querySelector('home-assistant').dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId }, bubbles: true, composed: true }));
  }, entity.entity_id);
  const shown = await until(() => detailsOpenFor(page, entity.attributes.friendly_name), Boolean, WAIT.dialog);
  if (!shown) throw failure(page, `The details of "${entity.attributes.friendly_name}" did not open.`);
  await settled(page);
  return details(page).first();
}

// Close the details, as its Close button does; wait for them to be gone.
async function closeDetails(page) {
  const box = details(page).first();
  if (!(await box.getByRole('button', { name: 'Close', exact: true }).first().isVisible().catch(() => false))) return;
  await press(box.getByRole('button', { name: 'Close', exact: true }).first());
  await until(() => box.getByRole('button', { name: 'Close', exact: true }).first().isVisible(), (v) => v === false, WAIT.dialog);
}

// The state the details show, as the app writes it ("Off", "71%", "Locked", "Closed"): the first words after the
// device's name and the banner's buttons.
async function detailsState(page, name) {
  const lines = await detailsText(page);
  const at = lines.findIndex((l) => l === words(name));
  return at >= 0 ? lines.slice(at + 1).find((l) => !/^(History|Settings|Menu|Related|Close)$/.test(l)) || '' : '';
}

// A question of the app (dialog-box): answered with its button, once it shows its title; waited for to be gone.
async function answer(page, title, button) {
  const box = page.locator('dialog-box').filter({ hasText: title });
  const shown = await until(() => box.first().getByRole('button', { name: button, exact: true }).isVisible(), Boolean, WAIT.dialog);
  if (!shown) throw failure(page, `Expected the question "${title}", but the app asked none.`);
  await settled(page);
  await press(box.first().getByRole('button', { name: button, exact: true }));
  await until(() => box.first().getByRole('button', { name: button, exact: true }).isVisible(), (v) => v === false, WAIT.dialog);
}

// An entry of the sidebar by its words: a link on 2026.11 ("Overview" …), a list item on 2026.5.
const sidebarEntry = (page, text) => page.locator('ha-sidebar').getByText(text, { exact: true }).first();

// The notifications drawer: a dialog on 2026.11, an aside on 2026.5.
const drawer = (page) => page.locator('notification-drawer').first();
async function openDrawer(world) {
  const page = world.page;
  if (!(await sidebar(page).isVisible())) await page.goto(url(world, '/home'));
  if ((await signedState(page)) !== 'in') throw failure(page, 'Expected to be signed in to read the notifications, but the page shows the sign-in.');
  if (!(await drawer(page).getByRole('button', { name: 'Close', exact: true }).first().isVisible().catch(() => false))) {
    await sidebarEntry(page, 'Notifications').click();
  }
  await until(() => drawer(page).getByRole('button', { name: 'Close', exact: true }).first().isVisible(), Boolean, WAIT.dialog);
  await settled(page);
  return drawer(page);
}
async function closeDrawer(page) {
  const close = drawer(page).getByRole('button', { name: 'Close', exact: true }).first();
  if (await close.isVisible().catch(() => false)) {
    await press(close);
    await until(() => close.isVisible(), (v) => v === false, WAIT.dialog);
  }
}

// A tile of a device, by its name: its main part is a button "<name> <state>"; its toggle, the icon beside it
// (ha-tile-icon: "Toggle <name>" on 2026.11, no name on 2026.5).
function tile(page, name) {
  const main = page.getByRole('button', { name: new RegExp(`^${esc(name)}(\\s|$)`) });
  return { card: page.locator('hui-tile-card').filter({ has: main }).first(), main: main.first() };
}

module.exports = {
  HINTS, failure, WAIT, sleep, esc, words, until, settled, press, base, url, account, loginFlow, sidebar, logInButton, signedState,
  token, api, entityNamed, stateOf, details, detailsText, detailsOpenFor, openDetails, closeDetails, detailsState, answer, sidebarEntry, drawer,
  openDrawer, closeDrawer, tile,
};
