import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { ME, OTHER, OUTFIT } from '../support/world.js';

Given('the social service is running', function () {
  assert.ok(this.base);
});

Given('the user is not authenticated', function () {
  this.auth = null;
});

Given('the user is authenticated', function () {
  this.auth = 'Bearer token';
});

Given('the user has an outfit in the closet', function () {
  this.outfitId = OUTFIT;
});

Given('a friend has shared an outfit', async function () {
  const post = await this.send('POST', '/posts', { kind: 'OUTFIT', outfit_id: OUTFIT });
  assert.equal(this.response.status, 201);
  this.postId = post.id;
  this.calls.length = 0;
});

When('the user requests the community feed', async function () {
  await this.send('GET', '/posts');
});

When('the user shares the outfit with the caption {string}', async function (caption) {
  this.calls.length = 0;
  await this.send('POST', '/posts', { kind: 'OUTFIT', caption, outfit_id: this.outfitId });
});

When('the user shares an outfit without choosing it', async function () {
  await this.send('POST', '/posts', { kind: 'OUTFIT' });
});

When('the user follows another user', async function () {
  this.calls.length = 0;
  await this.send('PUT', `/people/${OTHER}/follow`);
});

When('the user follows their own profile', async function () {
  await this.send('PUT', `/people/${ME}/follow`);
});

When('the user stops following another user', async function () {
  await this.send('DELETE', `/people/${OTHER}/follow`);
});

When('the user likes the shared outfit', async function () {
  await this.send('PUT', `/posts/${this.postId}/like`);
});

When('the user removes the like from the shared outfit', async function () {
  await this.send('DELETE', `/posts/${this.postId}/like`);
});

When('the user comments {string} on the shared outfit', async function (body) {
  await this.send('POST', `/posts/${this.postId}/comments`, { body });
});

Then('the response status is {int}', function (status) {
  assert.equal(this.response.status, status);
});

Then('the error code is {string}', function (code) {
  assert.equal(this.body.error.code, code);
});

Then('the post kind is {string}', function (kind) {
  assert.equal(this.body.kind, kind);
});

Then('the post caption is {string}', function (caption) {
  assert.equal(this.body.caption, caption);
});

Then('the post photos are served through signed links', function () {
  assert.match(this.body.image_url, /^https:\/\/signed\//);
  assert.ok(this.body.pieces.every((piece) => piece.image_url.startsWith('https://signed/')));
});

Then('the follow relation is saved for the user', function () {
  const insert = this.calls.find((call) => call[0] === 'insert');
  assert.deepEqual(insert[2], { follower_id: ME, followee_id: OTHER });
});

Then('the like is saved for the user', function () {
  const insert = this.calls.find((call) => call[0] === 'insert');
  assert.deepEqual(insert[2], { post_id: this.postId, user_id: ME });
});

Then('the comment body is {string}', function (body) {
  assert.equal(this.body.body, body);
});
