import { ApiError, notFound, unauthenticated } from '../application/errors.js';

export const body = (req) => (req.body && typeof req.body === 'object' ? req.body : {});

/** Every route needs an IAM session; `onUser` prepares the signed-in user's data. */
export function authenticate(identities, onUser) {
  return async (req, _res, next) => {
    const bearer = req.get('authorization') ?? '';
    if (!bearer.startsWith('Bearer ') || bearer.length > 8192) throw unauthenticated();
    const user = await identities.me(bearer);
    await onUser(user);
    req.userId = user.id;
    req.bearer = bearer;
    next();
  };
}

export function unknownRoute() {
  throw notFound('Ruta inexistente.');
}

export function errorHandler(error, _req, res, _next) {
  const known = error instanceof ApiError;
  const status = error.status ?? 500;
  if (status === 500) console.error(error);
  // body-parser errors carry a status but no code of ours.
  const code = known ? error.code : status < 500 ? 'INVALID_ARGUMENT' : 'INTERNAL';
  const message = known ? error.message : status < 500 ? 'Cuerpo inválido o demasiado grande.' : 'Fallo inesperado.';
  res.status(status).json({ error: { code, message } });
}
