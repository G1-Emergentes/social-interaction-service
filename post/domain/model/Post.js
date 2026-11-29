// A shared photo, outfit or AI look, with a snapshot of the pieces used.
import { invalid } from '../../../shared/application/errors.js';
import { text, uuid } from '../../../shared/domain/validation.js';

const KINDS = ['PHOTO', 'OUTFIT', 'LOOK'];
const FEEDS = ['all', 'following', 'saved'];

/** What was asked to be published, validated before anything is read from the closet. */
export function publication(input) {
  const caption = text(input.caption, 'caption', 500);
  const kind = input.kind ?? 'PHOTO';
  if (!KINDS.includes(kind)) throw invalid('kind: PHOTO, OUTFIT o LOOK.');
  if (input.photo != null && typeof input.photo !== 'string') throw invalid('photo debe ser base64.');
  const photo = kind === 'PHOTO' && input.photo ? Buffer.from(input.photo, 'base64') : null;
  if (kind === 'PHOTO' && !photo) throw invalid('Falta la foto.');
  if (kind !== 'PHOTO' && !input.outfit_id) throw invalid('Falta el outfit.');
  return { kind, caption, photo, outfitId: input.outfit_id ? uuid(input.outfit_id) : null };
}

/** The picture that represents the post. */
export function cover({ kind, photo }, outfit) {
  const chosen = { PHOTO: photo, LOOK: outfit?.look, OUTFIT: outfit?.pieces.find((p) => p.photo)?.photo }[kind];
  if (!chosen) throw invalid(kind === 'LOOK' ? 'Ese outfit no tiene un look guardado.' : 'El outfit no tiene fotos.');
  return chosen;
}

/** The description and other private fields of the garment are not shared. */
export const piece = (garment, imagePath) => ({
  name: garment.name,
  category: garment.category,
  subcategory: garment.subcategory ?? null,
  colors: garment.colors ?? [],
  styles: garment.styles ?? [],
  image_path: imagePath,
});

export function feedFilter({ mode = 'all', before = null, author, q }) {
  if (!FEEDS.includes(mode)) throw invalid('mode: all, following o saved.');
  if (before !== null && Number.isNaN(Date.parse(before))) throw invalid('before debe ser una fecha.');
  return { mode, before, author: author ? uuid(author) : null, query: text(q, 'q', 60) || null };
}
