import { PostRepository } from '../domain/repositories/PostRepository.js';

const MARKS = { like: 'social_likes', save: 'social_saves' };
const COMMENT = 'id,body,created_at,user_id,author:social_profiles(username,display_name)';

export class SupabasePostRepository extends PostRepository {
  constructor(db) {
    super();
    this.db = db;
  }

  feed(viewerId, { mode = 'all', author = null, post = null, query = null, before = null, limit }) {
    return this.db.rpc('social_feed', {
      p_viewer: viewerId, p_mode: mode, p_author: author, p_post: post,
      p_query: query, p_before: before, p_limit: limit,
    });
  }

  create({ id, userId, kind, caption, imagePath, pieces }) {
    return this.db.insert('social_posts', { id, user_id: userId, kind, caption, image_path: imagePath, pieces });
  }

  // Posts and comments are hidden rather than erased.
  async #hide(table, id, authorId) {
    const changed = await this.db.update(
      table,
      { id: `eq.${id}`, user_id: `eq.${authorId}`, deleted_at: 'is.null' },
      { deleted_at: new Date().toISOString() },
    );
    return changed.length > 0;
  }

  remove(postId, authorId) {
    return this.#hide('social_posts', postId, authorId);
  }

  mark(mark, postId, userId) {
    return this.db.insert(MARKS[mark], { post_id: postId, user_id: userId }, { ignoreDuplicates: true });
  }

  unmark(mark, postId, userId) {
    return this.db.remove(MARKS[mark], { post_id: `eq.${postId}`, user_id: `eq.${userId}` });
  }

  async comments(postId) {
    // shortcut: the newest 100 comments; paginate when a post gets more.
    const rows = await this.db.select('social_comments', {
      post_id: `eq.${postId}`, deleted_at: 'is.null', select: COMMENT, order: 'created_at.desc', limit: '100',
    });
    return rows.reverse();
  }

  async addComment(postId, userId, body) {
    const [row] = await this.db.insert('social_comments', { post_id: postId, user_id: userId, body });
    const [saved] = await this.db.select('social_comments', { id: `eq.${row.id}`, select: COMMENT });
    return saved;
  }

  removeComment(commentId, authorId) {
    return this.#hide('social_comments', commentId, authorId);
  }
}
