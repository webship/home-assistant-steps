# Home Assistant 2026.5.4's own pages raise "Transition was skipped. New ViewTransition started" (and log "Failure
# writing unhandled promise rejection to system log: Error: Cannot parse given Error object") when a page opens while
# the one before it still draws its view transition, as most of these scenarios do: the error is reported, not failed
# on (@js-warn). 2026.11.3 raises none, and its features keep the fail mode.
@js-warn
Feature: Signing in to the smart home
  The owner signs in through the sign-in page and out from the profile; a wrong password is refused with the page's
  own message and leaves a notification, which the scenario dismisses.

  Scenario: The owner signs in through the form, then out
    When I sign in to the smart home as "admin"
    Then I should be signed in to the smart home
    When I sign out of the smart home
    Then I should be signed out of the smart home

  Scenario: A wrong password is refused, and leaves a notification
    When I sign in to the smart home as "admin" with a wrong password
    Then the sign-in form should say "Invalid username or password"
    And I should be signed out of the smart home
    Given I am signed in to the smart home as "admin"
    Then the smart home's notifications should show "Login attempt failed"
    When I dismiss the smart home's notification "Login attempt failed"
    Then the smart home's notifications should not show "Login attempt failed"

  Scenario: Signed in the fast way, with the tokens of the first sign-in
    Given I am signed in to the smart home as "admin"
    Then I should be signed in to the smart home
