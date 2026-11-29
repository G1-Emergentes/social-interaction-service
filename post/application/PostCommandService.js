// Ports used here besides the repository:
//   outfits.outfit(id, bearer) -> { look, pieces: [{ garment, photo }] }, only the caller's own
//   storage.upload(path, bytes, contentType)
import { randomUUID } from 'node:crypto';
import { notFound } from '../../shared/application/errors.js';
import { uuid } from '../../shared/domain/validation.js';
import { commentBody } from '../domain/model/Comment.js';
import { image } from '../domain/model/Image.js';
import { cover, piece, publication } from '../domain/model/Post.js';

export class PostCommandService {
  constructor({ posts, queries, outfits, storage }) {
    Object.assign(this, { posts, queries, outfits, storage });
  }

  async #store(userId, postId, name, bytes) {
    const { type } = image(bytes);
    const path = `${userId}/${postId}/${name}`;
    await this.storage.upload(path, bytes, type);
    return path;
  }

  /** Photos are copied, so the closet stays private. Returns the new post id. */
  async publish(userId, bearer, input) {
    const request = publication(input);
    const outfit = request.outfitId ? await this.outfits.outfit(request.outfitId, bearer) : null;
    const picture = cover(request, outfit);

    const id = randomUUID();
    const imagePath = await this.#store(userId, id, 'cover', picture);
    const pieces = [];
    for (const [index, { garment, photo }] of (outfit?.pieces ?? []).entries()) {
      pieces.push(piece(garment, photo ? await this.#store(userId, id, `piece-${index}`, photo) : null));
    }
    await this.posts.create({ id, userId, kind: request.kind, caption: request.caption, imagePath, pieces });
    return id;
  }

  async remove(userId, postId) {
    if (!(await this.posts.remove(uuid(postId), userId))) throw notFound('Esa publicación no existe o no es tuya.');
  }

  async mark(mark, userId, postId) {
    const post = await this.queries.get(userId, postId);
    await this.posts.mark(mark, post.id, userId);
  }

  async unmark(mark, userId, postId) {
    await this.posts.unmark(mark, uuid(postId), userId);
  }

  async comment(userId, postId, body) {
    const post = await this.queries.get(userId, postId);
    const saved = await this.posts.addComment(post.id, userId, commentBody(body));
    return this.queries.asComment(userId, saved);
  }

  async removeComment(userId, commentId) {
    if (!(await this.posts.removeComment(uuid(commentId), userId))) {
      throw notFound('Ese comentario no existe o no es tuyo.');
    }
  }
}
