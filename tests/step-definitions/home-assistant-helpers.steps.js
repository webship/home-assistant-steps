'use strict';

// Helpers, the devices a person makes in the app (Settings, Devices & services, Helpers): a toggle helper made, listed
// and deleted. A toggle helper is turned on and off as any device ("When I turn "…" on").

const { When, Then } = require('@cucumber/cucumber');
const h = require('./home-assistant-support');

const HELPERS = '/config/helpers';

// The helpers' table, with its rows, waited for.
async function helpersPage(world) {
  const page = world.page;
  await page.goto(h.url(world, HELPERS));
  const create = page.getByRole('button', { name: /^Create helper$/i }).first();
  if (!(await h.until(() => create.isVisible(), Boolean, h.WAIT.page))) throw h.failure(page, 'Expected the helpers page, but it did not show (is an admin signed in?).');
  return page;
}
const helperRow = (page, name) => page.getByRole('row').filter({ hasText: new RegExp(`(^|\\s)${h.esc(name)}(\\s|$)`) });

/**
 * Make a toggle helper with its name: Create helper, Toggle, its Name, Create; wait for its row.
 *
 * Example #1: When I create the toggle helper "Webship test switch"
 * Example #2: And we create the toggle helper "Webship test mode"
 * Example #3: When I create the toggle helper "Webship test guest mode"
 * Example #4: Given I create the toggle helper "Webship test switch"
 * Example #5: And I create the toggle helper "Webship test away"
 */
When(/^(?:I |we )?create the toggle helper "([^"]*)"$/, async function (name) {
  const page = await helpersPage(this);
  await page.getByRole('button', { name: /^Create helper$/i }).first().click();
  const dialog = page.locator('dialog-helper-detail').first();
  const option = dialog.getByRole('option', { name: 'Toggle', exact: true });
  if (!(await h.until(() => option.isVisible(), Boolean, h.WAIT.dialog))) throw h.failure(page, 'Expected the helper dialog to offer "Toggle", but it does not.');
  await option.click();
  const field = dialog.getByRole('textbox', { name: /^Name\*?$/ });
  await field.waitFor({ timeout: h.WAIT.dialog });
  await field.fill(name);
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
  if (!(await h.until(() => helperRow(page, name).count(), (n) => n > 0, h.WAIT.state))) {
    throw h.failure(page, `Expected the helpers to list "${name}" once made, but they do not.`);
  }
});

/**
 * Delete a helper from its details' settings: Delete, and the app's question "Delete entity"; wait for its row to go.
 *
 * Example #1: When I delete the helper "Webship test switch"
 * Example #2: And we delete the helper "Webship test mode"
 * Example #3: When I delete the helper "Webship test guest mode"
 * Example #4: Then I delete the helper "Webship test switch"
 * Example #5: And I delete the helper "Webship test away"
 */
When(/^(?:I |we )?delete the helper "([^"]*)"$/, async function (name) {
  const page = this.page;
  const entity = await h.entityNamed(this, name, 'input_boolean');
  const box = await h.openDetails(this, entity);
  await h.press(box.getByRole('button', { name: 'Settings', exact: true }).first());
  const del = box.getByRole('button', { name: 'Delete', exact: true }).first();
  if (!(await h.until(() => del.isVisible(), Boolean, h.WAIT.dialog))) throw h.failure(page, `Expected the settings of "${name}" to offer Delete, but they do not.`);
  await h.settled(page);
  await h.press(del);
  await h.answer(page, 'Delete entity', 'Delete');
  const gone = await h.until(async () => (await h.api(this, 'GET', `/api/states/${entity.entity_id}`)).status, (s) => s === 404, h.WAIT.state);
  if (gone !== 404) throw h.failure(page, `Expected the helper "${name}" to be gone, but the app still has it.`);
});

/**
 * The helpers page lists a helper, or does not, by its name; waited for.
 *
 * Example #1: Then the helpers should list "Webship test switch"
 * Example #2: Then the helpers should not list "Webship test switch"
 * Example #3: And the helpers should list "Webship test mode"
 * Example #4: And the helpers should not list "Webship test mode"
 * Example #5: Then the helpers should list "Webship test away"
 */
Then(/^the helpers should (not )?list "([^"]*)"$/, async function (not, name) {
  const page = await helpersPage(this);
  const want = !not;
  const listed = await h.until(async () => (await helperRow(page, name).count()) > 0, (v) => v === want, h.WAIT.state);
  if (listed !== want) throw h.failure(page, `Expected the helpers ${want ? '' : 'not '}to list "${name}", but they ${listed ? 'do' : 'do not'}.`);
});
