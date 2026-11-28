# Home Assistant 2026.5.4's own pages raise "Transition was skipped. New ViewTransition started" (and log "Failure
# writing unhandled promise rejection to system log: Error: Cannot parse given Error object") when a page opens while
# the one before it still draws its view transition, as most of these scenarios do: the error is reported, not failed
# on (@js-warn). 2026.11.3 raises none, and its features keep the fail mode.
@js-warn
Feature: Devices
  The demo's devices: a light turned on and off from its details, a light toggled from its tile on the page of the
  Lights summary, a lock and a cover read in their details. Each one is left as the scenario found it.

  Background:
    Given I am signed in to the smart home as "admin"

  Scenario: A light turned on and off again from its details
    When I turn "Bed Light" on
    Then "Bed Light" should be on
    And the device "Bed Light" should show "Brightness"
    When I close the device's details
    And I turn "Bed Light" off
    Then "Bed Light" should be off
    And the device "Bed Light" should show "Off"
    And I close the device's details

  Scenario: A light toggled from its tile on the page of the Lights summary
    Given I turn "Kitchen Lights" off
    When I open the "Lights" summary
    Then the tile of "Kitchen Lights" should say "Off"
    When I toggle the tile of "Kitchen Lights"
    Then "Kitchen Lights" should be on
    When I toggle the tile of "Kitchen Lights"
    Then the tile of "Kitchen Lights" should say "Off"
    And I turn "Kitchen Lights" on

  Scenario: A lock and a cover show their state in their details
    When I open the device "Front Door"
    Then the device "Front Door" should show "Locked"
    When I close the device's details
    Then the device "Kitchen Window" should show "Closed"
    And I close the device's details
