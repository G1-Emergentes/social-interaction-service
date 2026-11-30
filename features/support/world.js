import { After, Before, setWorldConstructor } from '@cucumber/cucumber';
import { createApp } from '../../app.js';

export const ME = '11111111-1111-1111-1111-111111111111';
export const OTHER = '22222222-2222-2222-2222-222222222222';
export const OUTFIT = '33333333-3333-3333-3333-333333333333';
const COMMENT = '44444444-4444-4444-4444-444444444444';
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

// In-memory doubles for Supabase, IAM and Digital Closet: the scenarios run without a database.
class SocialWorld {
  constructor() {
    this.calls = [];
    this.posts = [];
    this.comments = [];
    this.auth = null;
    this.response = null;
    this.body = null;
    const world = this;
    this.db = {
      async select(table) {
        if (table === 'social_comments') return world.comments;
        return [{ user_id: ME }];
      },
      async insert(table, row) {
        world.calls.push(['insert', table, row]);
        if (table === 'social_posts') world.posts.push({ ...row, created_at: '2026-11-29T00:00:00Z' });
        if (table === 'social_comments') {
          world.comments = [{ id: COMMENT, created_at: '2026-11-29T00:00:00Z', ...row }];
          return world.comments;
        }
        return [row];
      },
      async update() {
        return [];
      },
      async remove(table, filters) {
        world.calls.push(['remove', table, filters]);
      },
      async upload(path, _bytes, type) {
        world.calls.push(['upload', path, type]);
      },
      async sign(paths) {
        return new Map(paths.map((p) => [p, `https://signed/${p}`]));
      },
      async rpc(_name, args) {
        return world.posts.filter((p) => !args.p_post || p.id === args.p_post);
      },
    };
    this.closet = {
      async outfit() {
        return { look: null, pieces: [{ garment: { name: 'Polo', category: 'TOP', colors: ['WHITE'] }, photo: JPEG }] };
      },
    };
  }

  async send(method, path, body) {
    const response = await fetch(this.base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(this.auth ? { Authorization: this.auth } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    this.response = response;
    const text = await response.text();
    this.body = text ? JSON.parse(text) : null;
    return this.body;
  }
}
setWorldConstructor(SocialWorld);

Before(async function () {
  const iam = { me: async () => ({ id: ME, name: 'Ana' }) };
  this.server = createApp({ db: this.db, closet: this.closet, iam }).listen(0);
  await new Promise((resolve) => this.server.once('listening', resolve));
  this.base = `http://127.0.0.1:${this.server.address().port}/api/v1/social`;
});

After(function () {
  this.server?.close();
});
