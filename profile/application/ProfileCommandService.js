import { uuid } from '../../shared/domain/validation.js';
import { followTarget, initialProfile, profileChanges } from '../domain/model/Profile.js';

export class ProfileCommandService {
  constructor(profiles) {
    this.profiles = profiles;
  }

  async ensure(user) {
    if (!(await this.profiles.exists(user.id))) await this.profiles.create(initialProfile(user));
  }

  update(userId, input) {
    return this.profiles.update(userId, profileChanges(input));
  }

  follow(userId, targetId) {
    return this.profiles.follow(userId, followTarget(userId, targetId));
  }

  unfollow(userId, targetId) {
    return this.profiles.unfollow(userId, uuid(targetId));
  }
}
