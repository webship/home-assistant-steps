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
