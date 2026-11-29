import { randomUUID } from 'node:crypto';
import express from 'express';
import { ApiError, invalid, notFound } from './errors.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const USERNAME = /^[a-z0-9_.]{3,30}$/;
const PAGE = 20;

export function imageType(bytes) {
  if (bytes?.[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes?.length > 8 && bytes.readUInt32BE(0) === 0x89504e47) return 'image/png';
  if (bytes?.length > 12 && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

export function defaultUsername(name, userId) {
  const base = name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'user';
  return `${base}_${userId.replace(/-/g, '').slice(0, 6)}`;
}

const uuid = (value) => {
  if (!UUID.test(value ?? '')) throw invalid('Identificador inválido.');
  return value.toLowerCase();
};

function text(value, name, max, { required = false } = {}) {
  if (value !== undefined && value !== null && typeof value !== 'string') throw invalid(`${name} debe ser texto.`);
  const trimmed = (value ?? '').trim();
  if (trimmed.length > max) throw invalid(`${name} admite ${max} caracteres.`);
  if (required && !trimmed) throw invalid(`${name} es obligatorio.`);
  return trimmed;
}

export function createApp({ db, iam, closet }) {
  const app = express();
  app.disable('x-powered-by');
  app.get('/health', (_req, res) => res.type('text').send('ok'));

  const api = express.Router();

  // Every route needs an IAM session; the social profile is created on the first visit.
  api.use(async (req, _res, next) => {
    const bearer = req.get('authorization') ?? '';
    if (!bearer.startsWith('Bearer ') || bearer.length > 8192) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Token ausente, inválido o sesión rechazada.');
    }
    const user = await iam.me(bearer);
    const found = await db.select('social_profiles', { user_id: `eq.${user.id}`, select: 'user_id' });
    if (found.length === 0) {
      await db.insert(
        'social_profiles',
        {
          user_id: user.id,
          username: defaultUsername(user.name, user.id),
          display_name: user.name.trim().slice(0, 80) || 'Mirage user',
        },
        { ignoreDuplicates: true },
      );
    }
    req.userId = user.id;
    req.bearer = bearer;
    next();
  });
  // Parsed after authentication, so strangers cannot make the service buffer large bodies.
  api.use(express.json({ limit: '12mb' }));

  const body = (req) => (req.body && typeof req.body === 'object' ? req.body : {});

  // ---- people ----
  const people = (viewer, { query = null, user = null } = {}) =>
    db.rpc('social_people', { p_viewer: viewer, p_query: query, p_user: user, p_limit: 30 });

  async function person(viewer, id) {
    const [found] = await people(viewer, { user: id });
    if (!found) throw notFound('Ese perfil no existe.');
    return found;
  }

  api.get('/me', async (req, res) => res.json(await person(req.userId, req.userId)));

  api.put('/me', async (req, res) => {
    const input = body(req);
    const username = text(input.username, 'username', 30, { required: true }).toLowerCase();
    if (!USERNAME.test(username)) throw invalid('username: 3 a 30 letras, números, punto o guion bajo.');
    await db.update('social_profiles', { user_id: `eq.${req.userId}` }, {
      username,
      display_name: text(input.display_name, 'display_name', 80, { required: true }),
      bio: text(input.bio, 'bio', 200),
    });
    res.json(await person(req.userId, req.userId));
  });

  api.get('/people', async (req, res) => {
    const query = text(req.query.q, 'q', 60) || null;
    res.json({ items: await people(req.userId, { query }) });
  });

  api.get('/people/:id', async (req, res) => res.json(await person(req.userId, uuid(req.params.id))));

  api.put('/people/:id/follow', async (req, res) => {
    const id = uuid(req.params.id);
    if (id === req.userId) throw invalid('No puedes seguirte a ti.');
    await db.insert('social_follows', { follower_id: req.userId, followee_id: id }, { ignoreDuplicates: true });
    res.status(204).end();
  });

  api.delete('/people/:id/follow', async (req, res) => {
    await db.remove('social_follows', { follower_id: `eq.${req.userId}`, followee_id: `eq.${uuid(req.params.id)}` });
    res.status(204).end();
  });

  // ---- posts ----
  async function feed(viewer, { mode = 'all', author = null, post = null, query = null, before = null, limit = PAGE }) {
    const rows = await db.rpc('social_feed', {
      p_viewer: viewer, p_mode: mode, p_author: author, p_post: post,
      p_query: query, p_before: before, p_limit: limit,
    });
    const urls = await db.sign(
      rows.flatMap((p) => [p.image_path, ...p.pieces.map((piece) => piece.image_path)]).filter(Boolean),
    );
    return rows.map(({ image_path, pieces, ...post }) => ({
      ...post,
      image_url: urls.get(image_path) ?? null,
      pieces: pieces.map(({ image_path: path, ...piece }) => ({ ...piece, image_url: urls.get(path) ?? null })),
    }));
  }

  async function onePost(viewer, id) {
    const [post] = await feed(viewer, { post: id, limit: 1 });
    if (!post) throw notFound('Esa publicación no existe.');
    return post;
  }

  api.get('/posts', async (req, res) => {
    const mode = req.query.mode ?? 'all';
    if (!['all', 'following', 'saved'].includes(mode)) throw invalid('mode: all, following o saved.');
    const before = req.query.before ?? null;
    if (before !== null && Number.isNaN(Date.parse(before))) throw invalid('before debe ser una fecha.');
    const items = await feed(req.userId, {
      mode,
      before,
      author: req.query.author ? uuid(req.query.author) : null,
      query: text(req.query.q, 'q', 60) || null,
    });
    res.json({ items, next_before: items.length === PAGE ? items.at(-1).created_at : null });
  });

  async function store(userId, postId, name, bytes) {
    const type = imageType(bytes);
    if (!type || bytes.length > 8 * 1024 * 1024) throw invalid('La foto debe ser JPG, PNG o WebP de hasta 8 MB.');
    const path = `${userId}/${postId}/${name}`;
    await db.upload(path, bytes, type);
    return path;
  }

  // Share a photo, a saved outfit or its AI look. Photos are copied: the closet stays private.
  api.post('/posts', async (req, res) => {
    const input = body(req);
    const caption = text(input.caption, 'caption', 500);
    const kind = input.kind ?? 'PHOTO';
    if (!['PHOTO', 'OUTFIT', 'LOOK'].includes(kind)) throw invalid('kind: PHOTO, OUTFIT o LOOK.');
    if (input.photo != null && typeof input.photo !== 'string') throw invalid('photo debe ser base64.');
    const photo = kind === 'PHOTO' && input.photo ? Buffer.from(input.photo, 'base64') : null;
    if (kind === 'PHOTO' && !photo) throw invalid('Falta la foto.');
    if (kind !== 'PHOTO' && !input.outfit_id) throw invalid('Falta el outfit.');
    const outfit = input.outfit_id ? await closet.outfit(uuid(input.outfit_id), req.bearer) : null;
    const cover = { PHOTO: photo, LOOK: outfit?.look, OUTFIT: outfit?.pieces.find((p) => p.photo)?.photo }[kind];
    if (!cover) throw invalid(kind === 'LOOK' ? 'Ese outfit no tiene un look guardado.' : 'El outfit no tiene fotos.');

    const id = randomUUID();
    const imagePath = await store(req.userId, id, 'cover', cover);
    const pieces = [];
    for (const [index, { garment, photo: piecePhoto }] of (outfit?.pieces ?? []).entries()) {
      pieces.push({
        name: garment.name,
        category: garment.category,
        subcategory: garment.subcategory ?? null,
        colors: garment.colors ?? [],
        styles: garment.styles ?? [],
        image_path: piecePhoto ? await store(req.userId, id, `piece-${index}`, piecePhoto) : null,
      });
    }
    await db.insert('social_posts', { id, user_id: req.userId, kind, caption, image_path: imagePath, pieces });
    res.status(201).json(await onePost(req.userId, id));
  });

  api.get('/posts/:id', async (req, res) => res.json(await onePost(req.userId, uuid(req.params.id))));

  api.delete('/posts/:id', async (req, res) => {
    const changed = await db.update(
      'social_posts',
      { id: `eq.${uuid(req.params.id)}`, user_id: `eq.${req.userId}`, deleted_at: 'is.null' },
      { deleted_at: new Date().toISOString() },
    );
    if (changed.length === 0) throw notFound('Esa publicación no existe o no es tuya.');
    res.status(204).end();
  });

  // ---- like and save ----
  for (const [route, table] of [['like', 'social_likes'], ['save', 'social_saves']]) {
    api.put(`/posts/:id/${route}`, async (req, res) => {
      const post = await onePost(req.userId, uuid(req.params.id));
      await db.insert(table, { post_id: post.id, user_id: req.userId }, { ignoreDuplicates: true });
      res.status(204).end();
    });
    api.delete(`/posts/:id/${route}`, async (req, res) => {
      await db.remove(table, { post_id: `eq.${uuid(req.params.id)}`, user_id: `eq.${req.userId}` });
      res.status(204).end();
    });
  }

  // ---- comments ----
  const COMMENT = 'id,body,created_at,user_id,author:social_profiles(username,display_name)';
  const comment = (viewer) => ({ user_id, ...row }) => ({ ...row, user_id, mine: user_id === viewer });

  api.get('/posts/:id/comments', async (req, res) => {
    const post = await onePost(req.userId, uuid(req.params.id));
    // shortcut: the newest 100 comments; paginate when a post gets more.
    const rows = await db.select('social_comments', {
      post_id: `eq.${post.id}`, deleted_at: 'is.null', select: COMMENT, order: 'created_at.desc', limit: '100',
    });
    res.json({ items: rows.reverse().map(comment(req.userId)) });
  });

  api.post('/posts/:id/comments', async (req, res) => {
    const post = await onePost(req.userId, uuid(req.params.id));
    const message = text(body(req).body, 'body', 300, { required: true });
    const [row] = await db.insert('social_comments', { post_id: post.id, user_id: req.userId, body: message });
    const [saved] = await db.select('social_comments', { id: `eq.${row.id}`, select: COMMENT });
    res.status(201).json(comment(req.userId)(saved));
  });

  api.delete('/comments/:id', async (req, res) => {
    const changed = await db.update(
      'social_comments',
      { id: `eq.${uuid(req.params.id)}`, user_id: `eq.${req.userId}`, deleted_at: 'is.null' },
      { deleted_at: new Date().toISOString() },
    );
    if (changed.length === 0) throw notFound('Ese comentario no existe o no es tuyo.');
    res.status(204).end();
  });

  app.use('/api/v1/social', api);
  app.use((_req, _res) => {
    throw notFound('Ruta inexistente.');
  });
  app.use((error, _req, res, _next) => {
    const status = error.status ?? 500;
    if (status === 500) console.error(error);
    // body-parser errors carry a status but no code.
    const code = error.code && error instanceof ApiError ? error.code : status < 500 ? 'INVALID_ARGUMENT' : 'INTERNAL';
    const message = error instanceof ApiError ? error.message : status < 500 ? 'Cuerpo inválido o demasiado grande.' : 'Fallo inesperado.';
    res.status(status).json({ error: { code, message } });
  });
  return app;
}
