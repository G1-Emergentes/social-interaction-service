@US35
Feature: Public profile and shared outfits
  As a Mirage user
  I want to share my outfits on my public profile
  So that my friends can explore my style

  Background:
    Given the social service is running

  Scenario: The community cannot be read without authentication
    Given the user is not authenticated
    When the user requests the community feed
    Then the response status is 401
    And the error code is "UNAUTHENTICATED"

  Scenario: An authenticated user shares an outfit from the closet
    Given the user is authenticated
    And the user has an outfit in the closet
    When the user shares the outfit with the caption " my look "
    Then the response status is 201
    And the post kind is "OUTFIT"
    And the post caption is "my look"
    And the post photos are served through signed links

  Scenario: An outfit cannot be shared without choosing it
    Given the user is authenticated
    When the user shares an outfit without choosing it
    Then the response status is 400
