import { ProfileRepository } from '../domain/repositories/ProfileRepository.js';

const row = ({ username, displayName, bio }) => ({ username, display_name: displayName, bio });

export class SupabaseProfileRepository extends ProfileRepository {
  constructor(db) {
    super();
    this.db = db;
  }

  async exists(userId) {
    const found = await this.db.select('social_profiles', { user_id: `eq.${userId}`, select: 'user_id' });
    return found.length > 0;
  }

  create(profile) {
    return this.db.insert('social_profiles', { user_id: profile.userId, ...row(profile) }, { ignoreDuplicates: true });
  }

  update(userId, changes) {
    return this.db.update('social_profiles', { user_id: `eq.${userId}` }, row(changes));
  }

  find(viewerId, { query = null, userId = null } = {}) {
    return this.db.rpc('social_people', { p_viewer: viewerId, p_query: query, p_user: userId, p_limit: 30 });
  }

  follow(followerId, followeeId) {
    return this.db.insert(
      'social_follows',
      { follower_id: followerId, followee_id: followeeId },
      { ignoreDuplicates: true },
    );
  }

  unfollow(followerId, followeeId) {
    return this.db.remove('social_follows', { follower_id: `eq.${followerId}`, followee_id: `eq.${followeeId}` });
  }
}
