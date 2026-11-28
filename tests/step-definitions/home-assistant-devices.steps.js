'use strict';

// Devices: turned on and off from their details, their state there and on their tiles, the overview's summaries.
// A device is named by the name a person reads (its friendly name). Its details (more-info) open with the app's own
// event; the state a step waits for is the one the app's server holds, read through its REST API with the page's
// own token, and the steps report what the page shows beside it.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./home-assistant-support');

const ON_OFF = { on: 'on', off: 'off' };

/**
 * Turn a device on or off from its details: its "Turn on" or "Turn off" button when it has them (a device that does
 * not report its state), else its Toggle; wait for the app to say the device is so, then close the details. A device
 * that is so already is left as it is.
 *
 * Example #1: When I turn "Bed Light" on
 * Example #2: When I turn "Bed Light" off
 * Example #3: And we turn "Decorative Lights" off
 * Example #4: When I turn "Webship test switch" on
 * Example #5: And I turn "Living Room Fan" on
 */
When(/^(?:I |we )?turn "([^"]*)" (on|off)$/, async function (name, want) {
  const page = this.page;
  const entity = await h.entityNamed(this, name);
  if (entity.state === ON_OFF[want]) return;
  const box = await h.openDetails(this, entity);
  const explicit = box.getByRole('button', { name: want === 'on' ? 'Turn on' : 'Turn off', exact: true });
  const toggle = box.getByRole('switch', { name: 'Toggle', exact: true }).or(box.getByRole('button', { name: 'Toggle', exact: true }));
  if (await explicit.count()) await h.press(explicit.first());
  else if (await toggle.count()) await h.press(toggle.first());
  else throw h.failure(page, `The details of "${name}" have no control to turn it ${want}.`, { hint: 'lights, switches, fans and toggle helpers turn on and off; a lock, a cover or a media player has controls of its own.' });
  const now = await h.until(async () => (await h.stateOf(this, entity.entity_id) || {}).state, (s) => s === ON_OFF[want], h.WAIT.state);
  if (now !== ON_OFF[want]) throw h.failure(page, `Expected "${name}" to be ${want}, but the app says "${now}".`);
  await h.closeDetails(page);
});

/**
 * The device is on, or off, as the app's server holds it; waited for.
 *
 * Example #1: Then "Bed Light" should be on
 * Example #2: Then "Bed Light" should be off
 * Example #3: And "Webship test switch" should be on
 * Example #4: Then "Decorative Lights" should be off
 * Example #5: And "Kitchen Lights" should be on
 */
Then(/^"([^"]*)" should be (on|off)$/, async function (name, want) {
  const entity = await h.entityNamed(this, name);
  const now = await h.until(async () => (await h.stateOf(this, entity.entity_id) || {}).state, (s) => s === ON_OFF[want], h.WAIT.state);
  if (now !== ON_OFF[want]) throw h.failure(this.page, `Expected "${name}" to be ${want}, but the app says "${now}".`);
});

/**
 * Open a device's details (its more-info dialog), as a tap on its card does.
 *
 * Example #1: When I open the device "Bed Light"
 * Example #2: And we open the device "Front Door"
 * Example #3: When I open the device "Kitchen Window"
 * Example #4: When I open the device "Webship test switch"
 * Example #5: And I open the device "Living Room Fan"
 */
When(/^(?:I |we )?open the device "([^"]*)"$/, async function (name) {
  const entity = await h.entityNamed(this, name);
  await h.openDetails(this, entity);
});

/**
 * Close the device's details that are open, with their Close button.
 *
 * Example #1: When I close the device's details
 * Example #2: And we close the device's details
 * Example #3: Then I close the device's details
 * Example #4: When we close the device's details
 * Example #5: And I close the device's details
 */
When(/^(?:I |we )?close the device's details$/, async function () {
  await h.closeDetails(this.page);
});

/**
 * A device's details show a text: its state as the app writes it ("Off", "71%", "Locked", "Closed"), or anything
 * else they show. They are opened when they are not, and left open.
 *
 * Example #1: Then the device "Bed Light" should show "Off"
 * Example #2: Then the device "Front Door" should show "Locked"
 * Example #3: And the device "Kitchen Window" should show "Closed"
 * Example #4: Then the device "Bed Light" should show "Brightness"
 * Example #5: And the device "Webship test switch" should show "On"
 */
Then(/^the device "([^"]*)" should show "([^"]*)"$/, async function (name, text) {
  const page = this.page;
  const entity = await h.entityNamed(this, name);
  if (!(await h.detailsOpenFor(page, name))) await h.openDetails(this, entity);
  const shown = await h.until(() => h.detailsText(page), (lines) => Array.isArray(lines) && lines.some((l) => l.includes(h.words(text))), h.WAIT.state);
  if (!Array.isArray(shown) || !shown.some((l) => l.includes(h.words(text)))) {
    throw h.failure(page, `Expected the details of "${name}" to show "${text}", but they show "${await h.detailsState(page, name)}" as its state.`);
  }
});

/**
 * Open a summary of the overview (/home) by its first words ("Lights", "Climate", "Security" …): its page of tiles.
 *
 * Example #1: When I open the "Lights" summary
 * Example #2: And we open the "Climate" summary
 * Example #3: When I open the "Security" summary
 * Example #4: When I open the "Media players" summary
 * Example #5: And I open the "Lights" summary
 */
When(/^(?:I |we )?open the "([^"]*)" summary$/, async function (title) {
  const page = this.page;
  await page.goto(h.url(this, '/home'));
  const button = page.getByRole('button', { name: new RegExp(`^${h.esc(title)}(\\s|$)`) }).first();
  if (!(await h.until(() => button.isVisible(), Boolean, h.WAIT.page))) {
    throw h.failure(page, `Expected the overview to show the "${title}" summary, but it shows none.`);
  }
  await button.click();
  // Its page is titled after it ("Lights – Home Assistant"), on both lines.
  const titled = await h.until(() => page.title(), (t) => (t || '').startsWith(`${title} `), h.WAIT.page);
  if (!(titled || '').startsWith(`${title} `)) {
    throw h.failure(page, `Expected the page of the "${title}" summary, but the page is "${titled}".`);
  }
});

/**
 * A device's tile says its state ("Bed Light Off", "Ceiling Lights 71%"), as the page shows it; waited for.
 *
 * Example #1: Then the tile of "Bed Light" should say "Off"
 * Example #2: Then the tile of "Ceiling Lights" should say "71%"
 * Example #3: And the tile of "Bed Light" should say "On"
 * Example #4: Then the tile of "Kitchen Lights" should say "Off"
 * Example #5: And the tile of "Bed Light" should say "71%"
 */
Then(/^the tile of "([^"]*)" should say "([^"]*)"$/, async function (name, text) {
  const page = this.page;
  // A tile's main part is named "<name> <state>", as a screen reader reads it.
  const own = page.getByRole('button', { name: new RegExp(`^${h.esc(name)}\\s+${h.esc(text)}$`) });
  if (await h.until(() => own.count(), (n) => n > 0, h.WAIT.state)) return;
  const now = await tileLabel(page, name);
  throw h.failure(page, `Expected the tile of "${name}" to say "${text}", but it says ${now ? `"${now}"` : 'nothing: there is no tile of it on this page'}.`);
});

// The name a tile reads as, "<name> <state>", or nothing.
async function tileLabel(page, name) {
  const snap = await page.getByRole('button', { name: new RegExp(`^${h.esc(name)}(\\s|$)`) }).first().ariaSnapshot({ timeout: 2000 }).catch(() => '');
  return h.words((snap.match(/button "([^"]*)"/) || [])[1] || '');
}

/**
 * Toggle a device from its tile's icon, as a tap on it does ("Toggle <name>" on 2026.11, an icon with no name on
 * 2026.5); wait for the tile to say another state.
 *
 * Example #1: When I toggle the tile of "Bed Light"
 * Example #2: And we toggle the tile of "Kitchen Lights"
 * Example #3: When I toggle the tile of "Ceiling Lights"
 * Example #4: When we toggle the tile of "Bed Light"
 * Example #5: And I toggle the tile of "Office RGBW Lights"
 */
When(/^(?:I |we )?toggle the tile of "([^"]*)"$/, async function (name) {
  const page = this.page;
  const { card, main } = h.tile(page, name);
  if (!(await h.until(() => main.isVisible(), Boolean, h.WAIT.page))) throw h.failure(page, `Expected a tile of "${name}" on this page, but there is none.`);
  const label = () => tileLabel(page, name);
  const before = await label();
  await card.locator('ha-tile-icon').getByRole('button').first().click();
  const after = await h.until(label, (v) => Boolean(v) && v !== before, h.WAIT.state);
  if (!after || after === before) throw h.failure(page, `Expected the tile of "${name}" to change from "${before}", but it did not.`);
});
