import { unauthenticated, unavailable } from '../application/errors.js';
import { call } from './httpCall.js';

/** Who a bearer token belongs to, asked to IAM on every request: a success is never cached. */
export class IamIdentityProvider {
  constructor(url) {
    this.url = url;
  }

  async me(bearer) {
    const response = await call(`${this.url}/api/v1/auth/me`, { headers: { Authorization: bearer } });
    if (response.status === 401 || response.status === 403) throw unauthenticated();
    const user = response.ok ? await response.json() : null;
    if (!user?.id) throw unavailable('IAM no respondió.');
    const meta = user.user_metadata ?? {};
    return { id: user.id, name: meta.display_name ?? meta.full_name ?? meta.name ?? '' };
  }
}
