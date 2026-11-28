# Home Assistant 2026.5.4's own pages raise "Transition was skipped. New ViewTransition started" when a page opens while
# the one before it still draws its view transition: reported, not failed on (@js-warn), as in its features.
# Each scenario fails at its last step by design. They change nothing on the site that they do not put back: they
# sign in, open pages and read, and the wrong password one leaves the notification a refused sign-in makes (the
# site's first-run check dismisses it before the next run).
@must-fail @js-warn
Feature: The site, asserted wrong
  Each scenario asserts something about the site that is not true, at its last step.

  Scenario: An account the run does not have
    Fails with: No account "nobody" in worldParameters.users.
    Given I am signed in to the smart home as "nobody"

  Scenario: Signed in, asserted signed out
    Fails with: Expected to be signed out of the smart home, but the page shows the app and its sidebar.
    Given I am signed in to the smart home as "admin"
    Then I should be signed out of the smart home

  Scenario: A message the sign-in page does not show
    Fails with: Expected the sign-in form to say "Welcome back", but it says "Invalid username or password
    When I sign in to the smart home as "admin" with a wrong password
    Then the sign-in form should say "Welcome back"

  Scenario: A light that is on, asserted off
    Fails with: Expected "Ceiling Lights" to be off, but the app says "on".
    Given I am signed in to the smart home as "admin"
    Then "Ceiling Lights" should be off

  Scenario: A device the app does not have
    Fails with: Expected a device named "Garden Fountain", but the app has none.
    Given I am signed in to the smart home as "admin"
    Then "Garden Fountain" should be on

  Scenario: A lock, turned on
    Fails with: The details of "Front Door" have no control to turn it on.
    Given I am signed in to the smart home as "admin"
    When I turn "Front Door" on

  Scenario: A state the details do not show
    Fails with: Expected the details of "Front Door" to show "Unlocked", but they show "Locked" as its state.
    Given I am signed in to the smart home as "admin"
    Then the device "Front Door" should show "Unlocked"

  Scenario: A summary the overview does not have
    Fails with: Expected the overview to show the "Gardens" summary, but it shows none.
    Given I am signed in to the smart home as "admin"
    When I open the "Gardens" summary

  Scenario: A tile that says another state
    Fails with: Expected the tile of "Ceiling Lights" to say "Off", but it says "Ceiling Lights 71%".
    Given I am signed in to the smart home as "admin"
    When I open the "Lights" summary
    Then the tile of "Ceiling Lights" should say "Off"

  Scenario: A helper the app does not have
    Fails with: Expected the helpers to list "Webship test nobody", but they do not.
    Given I am signed in to the smart home as "admin"
    Then the helpers should list "Webship test nobody"

  Scenario: An automation the app does not have
    Fails with: Expected the automations to list "Webship test nobody", but they do not.
    Given I am signed in to the smart home as "admin"
    Then the automations should list "Webship test nobody"

  Scenario: An automation that never ran
    Fails with: Expected the automations to list "Webship test nobody", but they do not.
    Given I am signed in to the smart home as "admin"
    Then the automation "Webship test nobody" should have run

  Scenario: A notification the drawer does not show
    Fails with: Expected the notifications to show "Webship test nothing", but they do not.
    Given I am signed in to the smart home as "admin"
    Then the smart home's notifications should show "Webship test nothing"

  Scenario: A notification to dismiss that is not there
    Fails with: Expected a notification "Webship test nothing" to dismiss, but there is none.
    Given I am signed in to the smart home as "admin"
    When I dismiss the smart home's notification "Webship test nothing"

  Scenario: A change the activity does not show
    Fails with: Expected the activity to show "Ceiling Lights" changed to "Purple", but its latest entries are:
    Given I am signed in to the smart home as "admin"
    Then the activity should show "Ceiling Lights" changed to "Purple"

  Scenario: A state the API does not give
    Fails with: Expected the entity "light.ceiling_lights" to be "off", but the API says "on".
    Given I am signed in to the smart home's API as "admin"
    Then the entity "light.ceiling_lights" should be "off"

  Scenario: A service the app does not have
    Fails with: The service "light.no_such_service" answered 400
    Given I am signed in to the smart home's API as "admin"
    When I call the service "light.no_such_service" on "light.ceiling_lights"
