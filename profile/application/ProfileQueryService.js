import { notFound } from '../../shared/application/errors.js';
import { text, uuid } from '../../shared/domain/validation.js';

export class ProfileQueryService {
  constructor(profiles) {
    this.profiles = profiles;
  }

  async get(viewerId, userId) {
    const [found] = await this.profiles.find(viewerId, { userId: uuid(userId) });
    if (!found) throw notFound('Ese perfil no existe.');
    return found;
  }

  search(viewerId, query) {
    return this.profiles.find(viewerId, { query: text(query, 'q', 60) || null });
  }
}
