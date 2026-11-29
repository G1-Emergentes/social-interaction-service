// Port: what the post use cases need from persistence.
export class PostRepository {
  /** Posts as seen by `viewerId`, newest first. */
  async feed(viewerId, filter) {
    throw new Error('not implemented');
  }

  async create(post) {
    throw new Error('not implemented');
  }

  /** @returns {Promise<boolean>} false when it is not the author's or no longer exists. */
  async remove(postId, authorId) {
    throw new Error('not implemented');
  }

  /** mark: 'like' or 'save'. */
  async mark(mark, postId, userId) {
    throw new Error('not implemented');
  }

  async unmark(mark, postId, userId) {
    throw new Error('not implemented');
  }

  async comments(postId) {
    throw new Error('not implemented');
  }

  async addComment(postId, userId, body) {
    throw new Error('not implemented');
  }

  /** @returns {Promise<boolean>} false when it is not the author's or no longer exists. */
  async removeComment(commentId, authorId) {
    throw new Error('not implemented');
  }
}
