@US36
Feature: Follow friends
  As a Mirage user
  I want to follow other users
  So that I stay connected with their style profiles

  Background:
    Given the social service is running
    And the user is authenticated

  Scenario: The user follows another user
    When the user follows another user
    Then the response status is 204
    And the follow relation is saved for the user

  Scenario: The user cannot follow themselves
    When the user follows their own profile
    Then the response status is 400

  Scenario: The user stops following another user
    When the user stops following another user
    Then the response status is 204
