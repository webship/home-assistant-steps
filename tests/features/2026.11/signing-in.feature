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
