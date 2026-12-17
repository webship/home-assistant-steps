# home-assistant-steps

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/home-assistant-steps) · [GitHub](https://github.com/webship/home-assistant-steps) · [Issues](https://github.com/webship/home-assistant-steps/issues) · [Releases](https://github.com/webship/home-assistant-steps/releases) · [Docs](https://webship.co/docs/webship-js/2.0.x/home-assistant-step-definitions) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

<p align="center"><img src="https://raw.githubusercontent.com/webship/home-assistant-steps/2.0.x/assets/logo.svg" alt="Home Assistant logo" width="96"></p>

Cucumber step definitions for Home Assistant, the open-source home automation platform, for
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js.

Home Assistant draws its pages in the browser from what its server sends over a WebSocket, inside web components with
shadow DOM: a device's state is the text of its tile, its details open in a dialog, helpers and automations are made in
its settings, notifications wait in a drawer, and what happened is in its activity. The steps work on them as a person
sees them, by the names a person reads, and wait on what the app shows, never for a fixed time. No step phrase names the
app: they say "the smart home".

## Requirements

- Node.js 24 or newer.
- webship-js 2.0.20 or newer.
- Home Assistant 2026.11 or 2026.5 (the two lines this pack is proven on), and an account that may open its settings.

## Install

```bash
npm install --save-dev webship-js @webship-js/home-assistant-steps
```

List its step definitions in `cucumber.js`, after webship-js's own, and name the account in its world parameters, its
password from the environment:

```js
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/home-assistant-steps/tests/step-definitions/**/*.js',
  'tests/step-definitions/**/*.js',
],
worldParameters: {
  launchUrl: 'http://127.0.0.1:8123',
  users: {
    admin: { username: process.env.HA_ADMIN_USER || 'admin', password: process.env.HA_ADMIN_PASSWORD },
  },
},
```

With the [Webship Workspace](https://github.com/webship/workspace) and its Home Assistant plugin
(`@webship.co/workspace-home-assistant`), a Home Assistant is a command away, its owner made and this pack in its testing
setup.

## Quick start

```gherkin
Feature: The evening lights
  Scenario: An automation turns a light on when a helper turns on
    Given I am signed in to the smart home as "admin"
    And I create the toggle helper "Webship test evening"
    And I turn "Webship test evening" off
    And I turn "Bed Light" off
    When I create the automation "Webship test lights" with this YAML:
      """
      triggers:
        - trigger: state
          entity_id: input_boolean.webship_test_evening
          to: "on"
      actions:
        - action: light.turn_on
          target:
            entity_id: light.bed_light
      """
    And I turn "Webship test evening" on
    Then "Bed Light" should be on
    And the activity should show "Bed Light" changed to "On" by "automation: Webship test lights"
```

```gherkin
Feature: The API
  Scenario: A light switched through a service
    Given I am signed in to the smart home's API as "admin"
    When I call the service "light.turn_off" on "light.office_rgbw_lights"
    Then the entity "light.office_rgbw_lights" should be "off"
```

## How the steps find things and wait

- **Names.**
  - A device is named by its name, its friendly name, as its tile and its details show it ("Bed Light").
  - A helper and an automation by their name; a notification by a text of it; the account by its handle in
    `worldParameters.users`.
  - The steps of the API name an entity by its id ("light.bed_light") and a service by its domain and name
    ("light.turn_on").
- **Shadow DOM.** The app's pages are web components with open shadow DOM. Playwright's role, label and text locators
  reach inside them at page level, but a role looked for inside another role can miss: a dialog's content sits in other
  shadow trees than its role. So the steps scope by the component's own element: `ha-more-info-dialog` (a device's
  details), `dialog-box` (a question of the app), `dialog-helper-detail`, `notification-drawer`, `ha-sidebar`,
  `hui-tile-card`.
- **The details of a device** (its more-info) open with the event every card and list of the app fires,
  `hass-more-info`, on both lines. 2026.11 also opens them by the address (`?more-info-entity-id=`); 2026.5 does not.
- **A device's state.** The steps that wait for a device to be on or off read the state the app's server holds,
  through its REST API with the page's own token, and say what the page shows beside it when they fail. The steps that
  read a tile or the details read what the page shows.
- **Signing in.** The sign-in form is filled by its fields' roles. A sign-in the fast way gives the page the tokens of
  the account's first sign-in of the run, as the app keeps them ("Keep me logged in"); a sign-out ends that session.
- **Questions.** A delete or a sign-out asks first, in a dialog with its title ("Delete entity", "Delete automation?",
  "Log out?"): the steps answer it, and wait for it to be gone.
- **The activity** (/logbook) is read by the words of each entry, never by a time: its times follow the browser's time
  zone, and its words differ between the lines (see the findings).

Every failure says what was expected, what was found, the page, and a hint.

## The two lines

| | 2026.11 | 2026.5 |
| --- | --- | --- |
| The sidebar | links ("Overview" …) and a button "N Notifications N" | list items with their words |
| The notifications | a dialog | an aside |
| A tile's toggle | "Toggle <name>" | an icon with no name |
| The details by the address | yes | no |
| The profile | /profile/dashboard | /profile/general |
| Saving an automation that has its alias | at once | after its save dialog ("Rename") |
| The activity | "Bed Light→On By automation: …" | "Bed Light turned on triggered by automation …" |
| Its own errors in the browser | none | "Transition was skipped. New ViewTransition started" |

The steps take both.

## JavaScript

Home Assistant is drawn by JavaScript: the steps of its pages need it. The steps of the API need no browser.

The suite runs in a browser with JavaScript and fails a scenario on any error the page raises, except where its own
features say otherwise: on 2026.5, the app's pages raise "Transition was skipped. New ViewTransition started" when a
page opens while the one before it still draws its view transition, so that site's page features are tagged
`@js-warn`, with a comment. 2026.11 raises none.

## Steps

### `home-assistant-auth.steps.js` (6)

| Step | What it does |
| --- | --- |
| `When I sign in to the smart home as "…"` | The sign-in page: its Username and Password, Log in; waits for the app and its sidebar |
| `When I sign in to the smart home as "…" with a wrong password` | The same with a password made at random; waits for the page's message |
| `Given I am signed in to the smart home as "…"` | With the tokens of the account's first sign-in of the run, else the login flow |
| `When I sign out of the smart home` | The profile's Log out, and the question "Log out?" |
| `Then I should be signed in to\|out of the smart home` | The sidebar, or the sign-in page |
| `Then the sign-in form should say "…"` | The message above the sign-in page's fields |

### `home-assistant-devices.steps.js` (8)

| Step | What it does |
| --- | --- |
| `When I turn "…" on\|off` | From its details: "Turn on"/"Turn off", else its Toggle; waits for the state |
| `Then "…" should be on\|off` | The state the app holds, waited for |
| `When I open the device "…"` | Its details, the more-info dialog |
| `When I close the device's details` | Their Close |
| `Then the device "…" should show "…"` | In its details: its state as the app writes it ("Off", "71%", "Locked"), or any words of them |
| `When I open the "…" summary` | A summary of the overview ("Lights" …), and its page |
| `Then the tile of "…" should say "…"` | A tile, "<name> <state>" |
| `When I toggle the tile of "…"` | A tile's icon; waits for the tile to say another state |

### `home-assistant-helpers.steps.js` (3)

| Step | What it does |
| --- | --- |
| `When I create the toggle helper "…"` | Create helper, Toggle, its Name, Create |
| `When I delete the helper "…"` | Its details' settings, Delete, and the question "Delete entity" |
| `Then the helpers should [not] list "…"` | The helpers page, by name |

### `home-assistant-automations.steps.js` (4)

| Step | What it does |
| --- | --- |
| `When I create the automation "…" with this YAML:` | A new automation, its YAML in the editor's "Edit in YAML" (the alias written first when the YAML gives none), Save |
| `Then the automations should [not] list "…"` | The automations page, by name |
| `Then the automation "…" should have run` | Its row's "Last triggered", not "Never" |
| `When I delete the automation "…"` | Its editor's Menu, Delete, and the question "Delete automation?" |

### `home-assistant-notifications.steps.js` (3)

| Step | What it does |
| --- | --- |
| `Then the smart home's notifications should [not] show "…"` | The drawer the sidebar opens, by a text of a notification |
| `When I dismiss the smart home's notification "…"` | Its Dismiss; waits for it to go |
| `Then the activity should show "…" changed to "…" [by "…"]` | An entry of the activity, by its words |

### `home-assistant-api.steps.js` (4)

| Step | What it does |
| --- | --- |
| `Given I am signed in to the smart home's API as "…"` | The login flow: a token for the steps of the API |
| `When I call the service "domain.service" [on "entity.id"]` | `POST /api/services/<domain>/<service>`; its answer must be 200 |
| `Then the entity "entity.id" should be "…"` | `GET /api/states/<id>`, waited for |
| `When I make the notification "…"` | `persistent_notification.create`, its title and message the text |

## Users and roles

The accounts this suite signs in as, each with a real role of Home Assistant (the build makes them with its own tools).

| User | Role in Home Assistant | What they can do |
| --- | --- | --- |
| `admin` | owner (administrator) | Everything |

More roles: planned (`user`).

Roles as Home Assistant documents them: https://www.home-assistant.io/docs/configuration/user-configuration/

## The test account

The scenarios name the account by a handle, from `worldParameters.users` in `cucumber.js`. Its password comes from the
environment, never from a file: `HA_ADMIN_PASSWORD`, and `HA_ADMIN_USER` (default `admin`). The test sites' owner is
made at their onboarding; no scenario makes or removes an account.

What a scenario makes is test content, named "Webship test …" (a helper, an automation, a notification), and removed
before the scenario ends; a device a scenario changes is put back as the scenario found it. So the suite runs twice on
the same site.

## Phrases shared with other packs

None. Before its release the pack was checked against the 66 published packs. A first listing found five phrases it
shared with the Nextcloud pack and the Strapi pack ("I open the details of …", "I close the details", "the
notifications should show …", "I dismiss the notification …"); they now carry the app's own nouns ("the device …", "the
smart home's notifications"), and the listing again found none of its phrases in any other pack.

## Findings

Home Assistant is used as it ships. Read while the steps were written, left as they are and not filed:

1. **On Home Assistant 2026.5.4, the sign-in fields' labels are slotted into their shadow DOM** (`wa-input`): their
   `<label>`'s own text is empty, so a lookup by label finds no field, while the field's accessible name is
   "Username". webship-js's own `I fill in "Username" with "…"` finds none there (webship/webship-js#673 proposes the
   field's accessible name as a way in). 2026.11.3 draws the same fields in the light DOM with a real `<label>`, and
   webship-js's own fill works there. This pack fills the sign-in form by its fields' roles on both lines, and a wrong
   password has a step of its own.
2. **Home Assistant 2026.5.4's pages raise "Transition was skipped. New ViewTransition started"** (and log "Failure
   writing unhandled promise rejection to system log") when a page opens while the one before it still draws its view
   transition: that site's page features are tagged `@js-warn`. 2026.11.3 raises none.
3. **The demo integration is added through YAML only** (`demo:` in `configuration.yaml`): its config flow aborts with
   "not_implemented".
4. **A refused sign-in leaves a persistent notification,** "Login attempt failed", which the refusal scenario
   dismisses.
5. **A toggle helper made again under a name it had takes back the last state of that name:** the automation scenario
   turns its trigger off before it deletes it, so the next run starts from off.
6. **2026.5 asks for an automation's name in its save dialog** ("Rename") even when its YAML has an alias; 2026.11
   saves at once.
7. **The activity's words differ between the lines,** and its times follow the browser's time zone (the server runs
   UTC): entries are read by their words.
8. **Once the onboarding is done, `/api/onboarding` answers 404.**

## Home Assistant's own tests and this pack

Home Assistant's frontend has a Playwright suite of its own (`test/e2e`, Apache-2.0) against a mocked server: its app
shell and sidebar, its dashboard, its automation editor's save dialog, its onboarding. It was read for their flows;
nothing of it is in this repository.

## Testing this package

Two sites, each Home Assistant's official Container image (pinned by its digest), made at the run by
`.github/scripts/build-site.sh`: onboarded through its own API (the owner from the environment), its demo integration
added through YAML and one restart, then checked by `.github/scripts/first-run.js`, which also removes what a run left
behind ("Webship test …" helpers, automations and notifications, and "Login attempt failed"):

| Site | What it is |
| --- | --- |
| `2026.11` (default), `http://127.0.0.1:8550` | Home Assistant 2026.11.3, the latest |
| `2026.5`, `http://127.0.0.1:8551` | Home Assistant 2026.5.4, six months older |

The demo's devices are the fixtures: Bed Light (off), Ceiling Lights and Kitchen Lights (on, 71%), Decorative Lights,
Front Door (locked), Kitchen Window (closed), and the others of the demo.

```bash
npm ci
npx playwright install chromium
export HA_ADMIN_PASSWORD=…                            # the sites' owner, from the environment
bash .github/scripts/build-site.sh 2026.11            # and 2026.5
npx cucumber-js                                       # the 2026.11 site's suite
SITE=2026.5 npx cucumber-js                           # the 2026.5 site's
npm run test:must-fail                                # the assertions that must fail (SITE=2026.5 for the other site)
npm run test:examples                                 # every example and feature step resolves to one definition
npm run test:paths                                    # a feature named on the command line runs alone
bash .github/scripts/remove-site.sh 2026.11           # the site's container and its volume
```

CI does the same for each site, with a password made for the run: the suite twice, then the assertions that must fail,
each failing at its last step with the message it announces and a hint.

## How the steps were written

Every page a step touches was opened in a real browser first and read while it changed, on 2026.11.3, and compared on
2026.5.4 by script: when a tile turns after a toggle, what the details hold for each kind of device, what the
questions are named, where the notifications drawer is, what the activity says. The steps were written from that, and
are proven on Home Assistant 2026.11.3 and 2026.5.4, in English, with Chromium.

## Sponsor

Webship-js, its step packs, Webship Workspace and its plugins are free and open source. If they help your team, please [sponsor Webship](https://webship.co/sponsor). Sponsorship keeps them working with every new release of the platforms they test.

## License

MIT

## Logo

The logo is Simple Icons' Home Assistant icon (`icons/homeassistant.svg` of simple-icons 16.37.0, CC0-1.0), in the colour
the set lists for the brand (`#18BCF2`); its path is unmodified. It names the app the pack tests. Home Assistant and its
mark are the Open Home Foundation's. It is not covered by this package's licence.
