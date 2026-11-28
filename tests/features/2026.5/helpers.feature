# Home Assistant 2026.5.4's own pages raise "Transition was skipped. New ViewTransition started" (and log "Failure
# writing unhandled promise rejection to system log: Error: Cannot parse given Error object") when a page opens while
# the one before it still draws its view transition, as most of these scenarios do: the error is reported, not failed
# on (@js-warn). 2026.11.3 raises none, and its features keep the fail mode.
@js-warn
Feature: Helpers
  A toggle helper of the scenario's own: made, turned on and off, and deleted.

  Background:
    Given I am signed in to the smart home as "admin"

  Scenario: A toggle helper made, turned on and off, and deleted
    When I create the toggle helper "Webship test switch"
    Then the helpers should list "Webship test switch"
    When I turn "Webship test switch" on
    Then "Webship test switch" should be on
    When I turn "Webship test switch" off
    Then "Webship test switch" should be off
    When I delete the helper "Webship test switch"
    Then the helpers should not list "Webship test switch"
