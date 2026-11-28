'use strict';

// Notifications (the drawer the sidebar opens) and the activity (/logbook, "Activity" in the sidebar), read by their
// words. A refused sign-in leaves a notification, "Login attempt failed".

const { When, Then } = require('@cucumber/cucumber');
const h = require('./home-assistant-support');

// The notifications the drawer shows, by their words: each one its title, its message, its time, its Dismiss.
const item = (box, text) => box.locator('ha-persistent-notification-item, notification-item').filter({ hasText: text });

/**
 * The notifications show one with a text (its title or its message), or do not; read in the drawer the sidebar
 * opens, waited for, and the drawer closed again.
 *
 * Example #1: Then the smart home's notifications should show "Webship test notice"
 * Example #2: Then the smart home's notifications should not show "Login attempt failed"
 * Example #3: And the smart home's notifications should show "Login attempt failed"
 * Example #4: And the smart home's notifications should not show "Webship test notice"
 * Example #5: Then the smart home's notifications should show "Example Notification"
 */
Then(/^the smart home's notifications should (not )?show "([^"]*)"$/, async function (not, text) {
  const page = this.page;
  const want = !not;
  const box = await h.openDrawer(this);
  const shown = await h.until(async () => (await item(box, text).count()) > 0, (v) => v === want, h.WAIT.state);
  await h.closeDrawer(page);
  if (shown !== want) throw h.failure(page, `Expected the notifications ${want ? '' : 'not '}to show "${text}", but they ${shown ? 'do' : 'do not'}.`);
});

/**
 * Dismiss a notification, by a text of it, with its own Dismiss; wait for it to go, and close the drawer.
 *
 * Example #1: When I dismiss the smart home's notification "Login attempt failed"
 * Example #2: And we dismiss the smart home's notification "Webship test notice"
 * Example #3: When I dismiss the smart home's notification "Webship test notice"
 * Example #4: Then I dismiss the smart home's notification "Login attempt failed"
 * Example #5: And I dismiss the smart home's notification "Example Notification"
 */
When(/^(?:I |we )?dismiss the smart home's notification "([^"]*)"$/, async function (text) {
  const page = this.page;
  const box = await h.openDrawer(this);
  const one = item(box, text).first();
  if (!(await h.until(() => one.isVisible(), Boolean, h.WAIT.state))) {
    await h.closeDrawer(page);
    throw h.failure(page, `Expected a notification "${text}" to dismiss, but there is none.`);
  }
  await h.press(one.getByRole('button', { name: 'Dismiss', exact: true }));
  const gone = await h.until(async () => (await item(box, text).count()) === 0, Boolean, h.WAIT.state);
  await h.closeDrawer(page);
  if (!gone) throw h.failure(page, `Expected the notification "${text}" to go once dismissed, but it stayed.`);
});

/**
 * The activity shows a change of a device: its name, then what it changed to, and what changed it when the step says
 * it ("automation: Webship test lights" matches "By automation: Webship test lights" on 2026.11 and "triggered by
 * automation Webship test lights" on 2026.5). Read by the words of each entry, never by a time; waited for.
 *
 * Example #1: Then the activity should show "Bed Light" changed to "On"
 * Example #2: Then the activity should show "Bed Light" changed to "On" by "automation: Webship test lights"
 * Example #3: And the activity should show "Webship test switch" changed to "On"
 * Example #4: Then the activity should show "Bed Light" changed to "Off"
 * Example #5: And the activity should show "Decorative Lights" changed to "Off" by "Webship admin"
 */
Then(/^the activity should show "([^"]*)" changed to "([^"]*)"(?: by "([^"]*)")?$/, async function (name, state, by) {
  const page = this.page;
  await page.goto(h.url(this, '/logbook'));
  const plain = (t) => h.words(t).toLowerCase().replace(/[:→]/g, ' ').replace(/\s+/g, ' ');
  const changed = new RegExp(`${h.esc(plain(name))} (changed to |turned )?${h.esc(plain(state))}(\\s|$)`);
  const byWords = by ? plain(by) : '';
  const entries = page.locator('ha-logbook-renderer .entry, ha-logbook .entry');
  const found = await h.until(async () => {
    const all = (await entries.allInnerTexts()).map(plain);
    return all.some((e) => changed.test(e) && (!byWords || e.includes(byWords))) ? 'yes' : all.slice(0, 5).join(' | ');
  }, (v) => v === 'yes', h.WAIT.page);
  if (found !== 'yes') {
    throw h.failure(page, `Expected the activity to show "${name}" changed to "${state}"${by ? ` by "${by}"` : ''}, but its latest entries are: ${found || 'none'}.`);
  }
});
