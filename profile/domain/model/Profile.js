// A person's public face in Mirage. The account itself lives in IAM.
import { invalid } from '../../../shared/application/errors.js';
import { text, uuid } from '../../../shared/domain/validation.js';

const USERNAME = /^[a-z0-9_.]{3,30}$/;

export function defaultUsername(name, userId) {
  const base = name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'user';
  return `${base}_${userId.replace(/-/g, '').slice(0, 6)}`;
}

/** The profile created the first time a user reaches the community. */
export const initialProfile = ({ id, name }) => ({
  userId: id,
  username: defaultUsername(name, id),
  displayName: name.trim().slice(0, 80) || 'Mirage user',
  bio: '',
});

/** What the user may change, validated. */
export function profileChanges(input) {
  const username = text(input.username, 'username', 30, { required: true }).toLowerCase();
  if (!USERNAME.test(username)) throw invalid('username: 3 a 30 letras, números, punto o guion bajo.');
  return {
    username,
    displayName: text(input.display_name, 'display_name', 80, { required: true }),
    bio: text(input.bio, 'bio', 200),
  };
}

export function followTarget(followerId, targetId) {
  const id = uuid(targetId);
  if (id === followerId) throw invalid('No puedes seguirte a ti.');
  return id;
}
