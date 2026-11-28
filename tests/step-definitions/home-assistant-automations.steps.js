'use strict';

// Automations (Settings, Automations & scenes): made from YAML in the editor, listed, run, and deleted after the app's
// question. An automation is named by its name, its alias.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./home-assistant-support');

const LIST = '/config/automation/dashboard';

async function automationsPage(world) {
  const page = world.page;
  await page.goto(h.url(world, LIST));
  const create = page.getByRole('button', { name: /^Create automation$/i }).first();
  if (!(await h.until(() => create.isVisible(), Boolean, h.WAIT.page))) throw h.failure(page, 'Expected the automations page, but it did not show (is an admin signed in?).');
  return page;
}
const automationRow = (page, name) => page.getByRole('row').filter({ hasText: new RegExp(`(^|\\s)${h.esc(name)}(\\s|$)`) });

// The editor's own Menu, the first of the page: every trigger and action has a Menu of its own after it.
const editorMenu = (page) => page.getByRole('button', { name: 'Menu', exact: true }).first();

/**
 * Make an automation from YAML, as its editor's "Edit in YAML" takes it: a new automation, its YAML (its alias, the
 * name, is written first when the YAML gives none), Save; wait for the editor to open it under its own address.
 *
 * Example #1: When I create the automation "Webship test lights" with this YAML:
 * Example #2: And we create the automation "Webship test lights" with this YAML:
 * Example #3: When I create the automation "Webship test morning" with this YAML:
 * Example #4: Given I create the automation "Webship test lights" with this YAML:
 * Example #5: And I create the automation "Webship test away" with this YAML:
 */
When(/^(?:I |we )?create the automation "([^"]*)" with this YAML:$/, async function (name, yaml) {
  const page = this.page;
  const text = /^alias:/m.test(yaml) ? yaml : `alias: ${JSON.stringify(name)}\n${yaml}`;
  await page.goto(h.url(this, '/config/automation/edit/new'));
  const when = page.getByRole('heading', { name: 'When', exact: true }).first();
  if (!(await h.until(() => when.isVisible(), Boolean, h.WAIT.page))) throw h.failure(page, 'Expected the automation editor, but it did not show (is an admin signed in?).');
  await editorMenu(page).click();
  await page.getByRole('menuitem', { name: 'Edit in YAML', exact: true }).click();
  const editor = page.locator('.cm-content').first();
  await editor.waitFor({ timeout: h.WAIT.dialog });
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(text);
  await page.getByRole('button', { name: 'Save', exact: true }).last().click();
  // 2026.11 saves an automation that has its alias at once; 2026.5 asks for its name first, in its save dialog,
  // filled with the alias (its button "Rename").
  const isSaved = (u) => /\/config\/automation\/edit\/(?!new)[^/?]+/.test(u || '');
  const confirm = page.locator('ha-dialog-automation-save').first().getByRole('button', { name: /^(Save|Rename)$/ }).first();
  const next = await h.until(async () => (isSaved(page.url()) ? 'saved' : ((await confirm.isVisible()) ? 'dialog' : '')), Boolean, h.WAIT.state);
  if (next === 'dialog') await confirm.click();
  const saved = await h.until(() => page.url(), isSaved, h.WAIT.state);
  if (!/\/config\/automation\/edit\/(?!new)[^/?]+/.test(saved || '')) {
    const said = h.words(await page.locator('ha-alert').first().innerText().catch(() => ''));
    throw h.failure(page, `Expected the automation "${name}" to be saved, but the editor stayed on a new one${said ? `: "${said}"` : ''}.`, {
      hint: 'the YAML is Home Assistant\'s automation: triggers, conditions and actions (alias first); a mistake in it keeps the editor from saving.',
    });
  }
});

/**
 * The automations page lists an automation, or does not, by its name; waited for.
 *
 * Example #1: Then the automations should list "Webship test lights"
 * Example #2: Then the automations should not list "Webship test lights"
 * Example #3: And the automations should list "Webship test morning"
 * Example #4: And the automations should not list "Webship test morning"
 * Example #5: Then the automations should list "Webship test away"
 */
Then(/^the automations should (not )?list "([^"]*)"$/, async function (not, name) {
  const page = await automationsPage(this);
  const want = !not;
  const listed = await h.until(async () => (await automationRow(page, name).count()) > 0, (v) => v === want, h.WAIT.state);
  if (listed !== want) throw h.failure(page, `Expected the automations ${want ? '' : 'not '}to list "${name}", but they ${listed ? 'do' : 'do not'}.`);
});

/**
 * An automation has run: its row's "Last triggered" says when, not "Never"; waited for.
 *
 * Example #1: Then the automation "Webship test lights" should have run
 * Example #2: And the automation "Webship test lights" should have run
 * Example #3: Then the automation "Webship test morning" should have run
 * Example #4: And the automation "Webship test away" should have run
 * Example #5: Then the automation "Webship test lights" should have run
 */
Then(/^the automation "([^"]*)" should have run$/, async function (name) {
  const page = await automationsPage(this);
  const row = automationRow(page, name).first();
  const said = await h.until(async () => h.words(await row.innerText()), (t) => Boolean(t) && !/\bNever\b/.test(t), h.WAIT.state);
  if (!said) throw h.failure(page, `Expected the automations to list "${name}", but they do not.`);
  if (/\bNever\b/.test(said)) throw h.failure(page, `Expected the automation "${name}" to have run, but its row says "Never".`);
});

/**
 * Delete an automation: open it from the list, its editor's Menu, Delete, and the app's question "Delete automation?";
 * wait for the list without it.
 *
 * Example #1: When I delete the automation "Webship test lights"
 * Example #2: And we delete the automation "Webship test lights"
 * Example #3: When I delete the automation "Webship test morning"
 * Example #4: Then I delete the automation "Webship test away"
 * Example #5: And I delete the automation "Webship test lights"
 */
When(/^(?:I |we )?delete the automation "([^"]*)"$/, async function (name) {
  const page = await automationsPage(this);
  const row = automationRow(page, name).first();
  if (!(await h.until(() => row.isVisible(), Boolean, h.WAIT.state))) throw h.failure(page, `Expected the automations to list "${name}", but they do not.`);
  await row.getByText(name, { exact: true }).first().click();
  const when = page.getByRole('heading', { name: 'When', exact: true }).first();
  if (!(await h.until(() => when.isVisible(), Boolean, h.WAIT.page))) throw h.failure(page, `Expected the editor of "${name}", but it did not open.`);
  await editorMenu(page).click();
  await page.getByRole('menuitem', { name: 'Delete', exact: true }).first().click();
  await h.answer(page, 'Delete automation?', 'Delete');
  const back = await h.until(() => page.url(), (u) => (u || '').includes(LIST), h.WAIT.page);
  if (!(back || '').includes(LIST)) throw h.failure(page, `Expected the automations page after deleting "${name}", but the app stayed on its editor.`);
});
