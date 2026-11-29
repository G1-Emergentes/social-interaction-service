// Port: what the profile use cases need from persistence.
export class ProfileRepository {
  /** @returns {Promise<boolean>} */
  async exists(userId) {
    throw new Error('not implemented');
  }

  /** Does nothing when the profile already exists. */
  async create(profile) {
    throw new Error('not implemented');
  }

  async update(userId, changes) {
    throw new Error('not implemented');
  }

  /** Profiles as seen by `viewerId`, filtered by text or by user. */
  async find(viewerId, { query, userId } = {}) {
    throw new Error('not implemented');
  }

  async follow(followerId, followeeId) {
    throw new Error('not implemented');
  }

  async unfollow(followerId, followeeId) {
    throw new Error('not implemented');
  }
}
