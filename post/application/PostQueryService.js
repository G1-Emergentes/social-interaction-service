// Port used here besides the repository: storage.sign(paths) -> Map of path -> temporary URL.
import { notFound } from '../../shared/application/errors.js';
import { uuid } from '../../shared/domain/validation.js';
import { feedFilter } from '../domain/model/Post.js';

const PAGE = 20;

export class PostQueryService {
  constructor({ posts, storage }) {
    this.posts = posts;
    this.storage = storage;
  }

  /** Storage paths become short-lived links; the paths never leave the service. */
  async #read(viewerId, filter) {
    const rows = await this.posts.feed(viewerId, filter);
    const urls = await this.storage.sign(
      rows.flatMap((p) => [p.image_path, ...p.pieces.map((piece) => piece.image_path)]).filter(Boolean),
    );
    return rows.map(({ image_path, pieces, ...post }) => ({
      ...post,
      image_url: urls.get(image_path) ?? null,
      pieces: pieces.map(({ image_path: path, ...piece }) => ({ ...piece, image_url: urls.get(path) ?? null })),
    }));
  }

  async feed(viewerId, input) {
    const items = await this.#read(viewerId, { ...feedFilter(input), limit: PAGE });
    return { items, next_before: items.length === PAGE ? items.at(-1).created_at : null };
  }

  async get(viewerId, postId) {
    const [post] = await this.#read(viewerId, { post: uuid(postId), limit: 1 });
    if (!post) throw notFound('Esa publicación no existe.');
    return post;
  }

  asComment(viewerId, { user_id, ...comment }) {
    return { ...comment, user_id, mine: user_id === viewerId };
  }

  async comments(viewerId, postId) {
    const post = await this.get(viewerId, postId);
    const rows = await this.posts.comments(post.id);
    return rows.map((row) => this.asComment(viewerId, row));
  }
}
