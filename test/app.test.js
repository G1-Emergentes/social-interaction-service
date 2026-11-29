import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp, defaultUsername, imageType } from '../src/app.js';

const ME = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';
const OUTFIT = '33333333-3333-3333-3333-333333333333';
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

const calls = [];
let posts = [];
const db = {
  async select() {
    return [{ user_id: ME }];
  },
  async insert(table, row) {
    calls.push(['insert', table, row]);
    if (table === 'social_posts') posts = [{ ...row, created_at: '2026-11-29T00:00:00Z' }];
    return [row];
  },
  async update() {
    return [];
  },
  async remove(table, filters) {
    calls.push(['remove', table, filters]);
  },
  async upload(path, _bytes, type) {
    calls.push(['upload', path, type]);
  },
  async sign(paths) {
    return new Map(paths.map((p) => [p, `https://signed/${p}`]));
  },
  async rpc(_name, args) {
    return posts.filter((p) => !args.p_post || p.id === args.p_post);
  },
};
const closet = {
  async outfit(id, bearer) {
    calls.push(['outfit', id, bearer]);
    return { look: null, pieces: [{ garment: { name: 'Polo', category: 'TOP', colors: ['WHITE'] }, photo: JPEG }] };
  },
};

let server;
let base;
before(async () => {
  server = createApp({ db, closet, iam: { me: async () => ({ id: ME, name: 'Ana' }) } }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/v1/social`;
});
after(() => server.close());

const send = (method, path, body, auth = 'Bearer t') =>
  fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: auth } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test('helpers', () => {
  assert.equal(imageType(JPEG), 'image/jpeg');
  assert.equal(imageType(Buffer.from('<svg/>')), null);
  assert.equal(defaultUsername('José Pérez', ME), 'joseperez_111111');
  assert.equal(defaultUsername('', ME), 'user_111111');
});

test('without a token nothing is served', async () => {
  const response = await send('GET', '/posts', undefined, null);
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error.code, 'UNAUTHENTICATED');
});

test('rejects bad input', async () => {
  assert.equal((await send('POST', '/posts', { caption: 'nada' })).status, 400);
  assert.equal((await send('POST', '/posts', { photo: Buffer.from('texto').toString('base64') })).status, 400);
  assert.equal((await send('PUT', `/people/${ME}/follow`)).status, 400);
  assert.equal((await send('GET', '/posts/abc')).status, 400);
  assert.equal((await send('GET', '/posts?mode=x')).status, 400);
  // Not mine or missing: the owner filter changes no row.
  assert.equal((await send('DELETE', `/posts/${OTHER}`)).status, 404);
});

test('shares an outfit with copied photos and signed links', async () => {
  calls.length = 0;
  // The fake outfit has no saved look, so it can only be shared as an outfit.
  assert.equal((await send('POST', '/posts', { kind: 'LOOK', outfit_id: OUTFIT })).status, 400);
  assert.equal((await send('POST', '/posts', { kind: 'OUTFIT' })).status, 400);
  calls.length = 0;
  const response = await send('POST', '/posts', { kind: 'OUTFIT', caption: ' mi look ', outfit_id: OUTFIT });
  assert.equal(response.status, 201);
  const post = await response.json();
  assert.equal(post.kind, 'OUTFIT');
  assert.equal(post.caption, 'mi look');
  assert.match(post.image_url, /^https:\/\/signed\/.+\/cover$/);
  assert.match(post.pieces[0].image_url, /piece-0$/);
  assert.equal(post.pieces[0].image_path, undefined);
  assert.deepEqual(calls[0], ['outfit', OUTFIT, 'Bearer t']);
  assert.equal(calls.filter((c) => c[0] === 'upload').length, 2);
});

test('follow and unlike only touch my own rows', async () => {
  calls.length = 0;
  assert.equal((await send('PUT', `/people/${OTHER}/follow`)).status, 204);
  assert.equal((await send('DELETE', `/posts/${OTHER}/like`)).status, 204);
  assert.deepEqual(calls[0][2], { follower_id: ME, followee_id: OTHER });
  assert.deepEqual(calls[1][2], { post_id: `eq.${OTHER}`, user_id: `eq.${ME}` });
});
