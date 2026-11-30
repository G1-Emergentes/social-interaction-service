@US38
Feature: Reactions to shared outfits
  As a Mirage user
  I want to like and comment on the outfits of my friends
  So that I can interact with their outfits

  Background:
    Given the social service is running
    And the user is authenticated
    And a friend has shared an outfit

  Scenario: The user likes a shared outfit
    When the user likes the shared outfit
    Then the response status is 204
    And the like is saved for the user

  Scenario: The user removes a like
    When the user removes the like from the shared outfit
    Then the response status is 204

  Scenario: The user comments on a shared outfit
    When the user comments "Great combination" on the shared outfit
    Then the response status is 201
    And the comment body is "Great combination"

  Scenario: An empty comment is rejected
    When the user comments "" on the shared outfit
    Then the response status is 400
