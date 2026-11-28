'use strict';

// Signing in and out of the smart home. A scenario names an account by its handle in worldParameters.users (its
// password from the environment); the app keeps a session's tokens in the page's local storage ("Keep me logged in").

const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./home-assistant-support');

// The tokens each account got on its first sign-in of the run, by the address of the app: a later scenario signs in
// with them at once. A sign-out ends the session they belong to, so it forgets them.
const TOKENS = new Map();

/**
 * Sign in through the sign-in page, the way a person does: its Username and Password, then Log in; wait for the app
 * and its sidebar.
 *
 * Example #1: When I sign in to the smart home as "admin"
 * Example #2: When we sign in to the smart home as "admin"
 * Example #3: Given I sign in to the smart home as "admin"
 * Example #4: And I sign in to the smart home as "admin"
 * Example #5: When I sign in to the smart home as "admin"
 */
When(/^(?:I |we )?sign in to the smart home as "([^"]*)"$/, async function (handle) {
  const page = this.page;
  const who = h.account(this, handle);
  await page.goto(h.url(this, '/'));
  const state = await h.signedState(page);
  if (state === 'in') return;
  if (state !== 'out') throw h.failure(page, 'Expected the sign-in page, but the app shows neither it nor its sidebar.');
  await page.getByRole('textbox', { name: 'Username' }).fill(who.username);
  await page.getByRole('textbox', { name: 'Password' }).fill(who.password);
  await h.logInButton(page).click();
  const after = await h.until(async () => {
    if (await h.sidebar(page).isVisible()) return 'in';
    const alert = page.locator('ha-alert').first();
    if (await alert.isVisible()) return `refused: ${h.words(await alert.innerText())}`;
    return '';
  }, Boolean, h.WAIT.page);
  if (after !== 'in') throw h.failure(page, `The account "${handle}" was not signed in${after ? `: "${after.replace(/^refused: /, '')}"` : ''}.`);
});

/**
 * Sign in with a password the account does not have (made at random), through the sign-in page; wait for the page's
 * message. The scenarios about a refused sign-in read it next.
 *
 * Example #1: When I sign in to the smart home as "admin" with a wrong password
 * Example #2: When we sign in to the smart home as "admin" with a wrong password
 * Example #3: And I sign in to the smart home as "admin" with a wrong password
 * Example #4: Given I sign in to the smart home as "admin" with a wrong password
 * Example #5: When I sign in to the smart home as "admin" with a wrong password
 */
When(/^(?:I |we )?sign in to the smart home as "([^"]*)" with a wrong password$/, async function (handle) {
  const page = this.page;
  const who = h.account(this, handle);
  await page.goto(h.url(this, '/'));
  if ((await h.signedState(page)) !== 'out') throw h.failure(page, 'Expected the sign-in page, but the app shows its sidebar: sign out first.');
  await page.getByRole('textbox', { name: 'Username' }).fill(who.username);
  await page.getByRole('textbox', { name: 'Password' }).fill(`not-${require('crypto').randomBytes(6).toString('hex')}`);
  await h.logInButton(page).click();
  if (!(await h.until(() => page.locator('ha-alert').first().isVisible(), Boolean, h.WAIT.page))) {
    throw h.failure(page, `Expected the sign-in page to refuse "${handle}" with a wrong password, but it showed no message.`);
  }
});

/**
 * Be signed in, the fast way: with the tokens the account got on its first sign-in of the run, given to the page as
 * the app keeps them; else through the app's login flow. The scenarios about signing in use the form step.
 *
 * Example #1: Given I am signed in to the smart home as "admin"
 * Example #2: Given we are signed in to the smart home as "admin"
 * Example #3: And I am signed in to the smart home as "admin"
 * Example #4: Given I am signed in to the smart home as "admin"
 * Example #5: And we are signed in to the smart home as "admin"
 */
Given(/^(?:I am |we are )signed in to the smart home as "([^"]*)"$/, async function (handle) {
  const page = this.page;
  const key = `${h.base(this)}|${handle}`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (!TOKENS.has(key)) TOKENS.set(key, await h.loginFlow(this, handle));
    // The page's local storage is the app's address's: a small file of the app opens it first.
    await page.goto(h.url(this, '/manifest.json'));
    await page.evaluate((t) => localStorage.setItem('hassTokens', JSON.stringify(t)), TOKENS.get(key));
    await page.goto(h.url(this, '/home'));
    if ((await h.signedState(page)) === 'in') return;
    TOKENS.delete(key);
  }
  throw h.failure(page, `The account "${handle}" was not signed in: the app showed its sign-in page.`);
});

/**
 * Sign out from the profile (the account's entry, last in the sidebar): Log out, and the app's question "Log out?";
 * wait for the sign-in page.
 *
 * Example #1: When I sign out of the smart home
 * Example #2: When we sign out of the smart home
 * Example #3: And I sign out of the smart home
 * Example #4: Then I sign out of the smart home
 * Example #5: When I sign out of the smart home
 */
When(/^(?:I |we )?sign out of the smart home$/, async function () {
  const page = this.page;
  await page.goto(h.url(this, '/profile'));
  const out = page.getByRole('button', { name: 'Log out', exact: true }).first();
  if (!(await h.until(() => out.isVisible(), Boolean, h.WAIT.page))) throw h.failure(page, 'Expected the profile with its Log out, but the page shows none: is anyone signed in?');
  await out.click();
  await h.answer(page, 'Log out?', 'Log out');
  if ((await h.signedState(page)) !== 'out') throw h.failure(page, 'Expected the sign-in page after signing out, but the app still shows its sidebar.');
  // The session the tokens belonged to is over.
  for (const k of [...TOKENS.keys()]) if (k.startsWith(`${h.base(this)}|`)) TOKENS.delete(k);
});

/**
 * The app shows its sidebar (signed in), or its sign-in page (signed out).
 *
 * Example #1: Then I should be signed in to the smart home
 * Example #2: Then I should be signed out of the smart home
 * Example #3: And we should be signed in to the smart home
 * Example #4: Then we should be signed out of the smart home
 * Example #5: And I should be signed out of the smart home
 */
Then(/^(?:I|we) should be signed (in to|out of) the smart home$/, async function (which) {
  const want = which === 'in to' ? 'in' : 'out';
  const state = await h.signedState(this.page);
  if (state !== want) {
    throw h.failure(this.page, `Expected to be signed ${which} the smart home, but the page shows ${state === 'in' ? 'the app and its sidebar' : state === 'out' ? 'the sign-in page' : 'neither the app nor its sign-in page'}.`);
  }
});

/**
 * The message the sign-in page shows above its fields, after a sign-in it refused.
 *
 * Example #1: Then the sign-in form should say "Invalid username or password"
 * Example #2: And the sign-in form should say "Invalid username or password"
 * Example #3: Then the sign-in form should say "Invalid username"
 * Example #4: Then the sign-in form should say "password"
 * Example #5: And the sign-in form should say "Invalid username or password"
 */
Then(/^the sign-in form should say "([^"]*)"$/, async function (text) {
  const page = this.page;
  const alert = page.locator('ha-alert').first();
  const said = await h.until(async () => ((await alert.isVisible()) ? h.words(await alert.innerText()) : ''), (v) => Boolean(v) && v.includes(h.words(text)), h.WAIT.page);
  if (!said || !said.includes(h.words(text))) {
    throw h.failure(page, `Expected the sign-in form to say "${text}", but it says ${said ? `"${said}"` : 'nothing'}.`, {
      hint: 'the sign-in page shows its message above its fields after a sign-in it refused ("Invalid username or password").',
    });
  }
});
