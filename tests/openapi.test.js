// Swagger is served, and the contract lists exactly the routes the controllers register.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createApp } from '../app.js';
import { postController } from '../post/interfaces/PostController.js';
import { profileController } from '../profile/interfaces/ProfileController.js';

const contract = JSON.parse(readFileSync(new URL('../docs/openapi.json', import.meta.url), 'utf8'));

test('every route is documented', () => {
  const routes = [];
  const router = {};
  for (const method of ['get', 'put', 'post', 'delete']) {
    router[method] = (path) => routes.push(`${method} /api/v1/social${path.replace(':id', '{id}')}`);
  }
  profileController(router, {});
  postController(router, {});
  const documented = Object.entries(contract.paths)
    .filter(([path]) => path !== '/health')
    .flatMap(([path, operations]) => Object.keys(operations).map((method) => `${method} ${path}`));
  assert.deepEqual(documented.sort(), routes.sort());
});

test('swagger is served without a token', async (t) => {
  const server = createApp({ db: {}, iam: {}, closet: {} }).listen(0);
  t.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const path of ['/docs', '/openapi.json', '/docs/swagger-ui-bundle.js', '/docs/swagger-initializer.js']) {
    assert.equal((await fetch(base + path)).status, 200, path);
  }
  // Nothing else of the project is reachable.
  assert.equal((await fetch(`${base}/docs/../.env`)).status, 404);
  assert.equal((await fetch(`${base}/package.json`)).status, 404);
});
