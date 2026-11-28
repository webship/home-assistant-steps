'use strict';

// The REST API (/api/), with no browser: signed in through the app's login flow (a token for the run), a service
// called, an entity's state read, a notification made. What the steps of the pages also ask the API with, the page's
// own token, they take from the page.

const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./home-assistant-support');

/**
 * Sign in to the API through the app's login flow, as its sign-in page does it: a token for the steps of the API.
 *
 * Example #1: Given I am signed in to the smart home's API as "admin"
 * Example #2: Given we are signed in to the smart home's API as "admin"
 * Example #3: And I am signed in to the smart home's API as "admin"
 * Example #4: Given I am signed in to the smart home's API as "admin"
 * Example #5: And we are signed in to the smart home's API as "admin"
 */
Given(/^(?:I am |we are )signed in to the smart home's API as "([^"]*)"$/, async function (handle) {
  this.haApi = await h.loginFlow(this, handle);
});

/**
 * Call a service (domain.service), on an entity by its id or on none; its answer must be 200.
 *
 * Example #1: When I call the service "light.turn_on" on "light.bed_light"
 * Example #2: When I call the service "light.turn_off" on "light.bed_light"
 * Example #3: And we call the service "input_boolean.toggle" on "input_boolean.webship_test_switch"
 * Example #4: When I call the service "homeassistant.check_config"
 * Example #5: And I call the service "switch.turn_off" on "switch.decorative_lights"
 */
When(/^(?:I |we )?call the service "([a-z0-9_]+)\.([a-z0-9_]+)"(?: on "([a-z0-9_]+\.[a-z0-9_]+)")?$/, async function (domain, service, entityId) {
  const res = await h.api(this, 'POST', `/api/services/${domain}/${service}`, entityId ? { entity_id: entityId } : {});
  if (res.status !== 200) throw h.failure(this.page, `The service "${domain}.${service}" answered ${res.status}: ${res.text.slice(0, 160)}.`);
});

/**
 * An entity, by its id, has a state, as the API gives it ("on", "off", "locked", "closed" …); waited for.
 *
 * Example #1: Then the entity "light.bed_light" should be "on"
 * Example #2: Then the entity "light.bed_light" should be "off"
 * Example #3: And the entity "lock.front_door" should be "locked"
 * Example #4: Then the entity "cover.kitchen_window" should be "closed"
 * Example #5: And the entity "input_boolean.webship_test_switch" should be "on"
 */
Then(/^the entity "([a-z0-9_]+\.[a-z0-9_]+)" should be "([^"]*)"$/, async function (entityId, state) {
  const now = await h.until(async () => {
    const res = await h.api(this, 'GET', `/api/states/${entityId}`);
    return res.status === 200 ? res.json.state : `(${res.status})`;
  }, (s) => s === state, h.WAIT.state);
  if (now !== state) throw h.failure(this.page, `Expected the entity "${entityId}" to be "${state}", but the API says "${now}".`);
});

/**
 * Make a notification, as the service persistent_notification.create does: its title and its message the text.
 *
 * Example #1: When I make the notification "Webship test notice"
 * Example #2: And we make the notification "Webship test notice"
 * Example #3: When I make the notification "Webship test reminder"
 * Example #4: Given I make the notification "Webship test notice"
 * Example #5: And I make the notification "Webship test alarm"
 */
When(/^(?:I |we )?make the notification "([^"]*)"$/, async function (text) {
  const res = await h.api(this, 'POST', '/api/services/persistent_notification/create', { title: text, message: text });
  if (res.status !== 200) throw h.failure(this.page, `The notification "${text}" was not made: the API answered ${res.status}.`);
});
