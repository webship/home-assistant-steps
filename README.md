# home-assistant-steps

Cucumber step definitions for Home Assistant, the open-source home automation platform, for
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js.

Home Assistant draws its pages in the browser from what its server sends over a WebSocket: a device's state is the text
of its tile, its details open in a dialog, helpers and automations are made in its settings, and what happened is in its
activity. The steps work on them as a person sees them, by the names a person reads, and wait on what the app itself
shows, never for a fixed time. No step phrase names the app.

The steps, their features, the two test sites and CI come with the first release, `2.0.0`.
