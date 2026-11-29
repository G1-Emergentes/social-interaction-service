// The domain layer runs without Express or a database.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { imageType } from '../post/domain/model/Image.js';
import { cover, publication } from '../post/domain/model/Post.js';
import { defaultUsername, followTarget, profileChanges } from '../profile/domain/model/Profile.js';

const ME = '11111111-1111-1111-1111-111111111111';
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

test('images are recognised by their bytes', () => {
  assert.equal(imageType(JPEG), 'image/jpeg');
  assert.equal(imageType(Buffer.from('<svg/>')), null);
});

test('profile rules', () => {
  assert.equal(defaultUsername('José Pérez', ME), 'joseperez_111111');
  assert.equal(defaultUsername('', ME), 'user_111111');
  assert.equal(profileChanges({ username: ' Ana_1 ', display_name: 'Ana' }).username, 'ana_1');
  assert.throws(() => profileChanges({ username: 'a b', display_name: 'Ana' }));
  assert.throws(() => followTarget(ME, ME));
});

test('publication rules', () => {
  assert.throws(() => publication({ kind: 'VIDEO' }));
  assert.throws(() => publication({ kind: 'PHOTO' }));
  assert.throws(() => publication({ kind: 'LOOK' }));
  assert.throws(() => cover({ kind: 'LOOK' }, { look: null, pieces: [] }));
  assert.equal(cover({ kind: 'OUTFIT' }, { pieces: [{ photo: null }, { photo: JPEG }] }), JPEG);
});
