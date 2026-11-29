// The other Mirage services, called directly with the user's own token.
import { ApiError, call, invalid, notFound, unavailable } from './errors.js';

async function getJson(url, bearer) {
  const response = await call(url, { headers: { Authorization: bearer } });
  if (response.status === 401 || response.status === 403) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Token ausente, inválido o sesión rechazada.');
  }
  if (response.status === 404) return null;
  if (!response.ok) throw unavailable('Dependencia temporalmente no disponible.');
  return response.json();
}

export const iam = (url) => ({
  async me(bearer) {
    // IAM checks the session on every call: a success is never cached.
    const user = await getJson(`${url}/api/v1/auth/me`, bearer);
    if (!user?.id) throw unavailable('IAM no respondió.');
    const meta = user.user_metadata ?? {};
    return { id: user.id, name: meta.display_name ?? meta.full_name ?? meta.name ?? '' };
  },
});

export function closet(url) {
  async function image(path, bearer) {
    const access = await getJson(`${url}${path}/image-access`, bearer).catch((e) => {
      if (e.status === 401) throw e;
      return null;
    });
    if (!access?.url) return null;
    const response = await call(access.url);
    if (!response.ok) throw unavailable('No se pudo leer la foto del closet.');
    return Buffer.from(await response.arrayBuffer());
  }

  return {
    /** The shared outfit, its pieces and photos, read with the author's token (so only their own). */
    async outfit(id, bearer) {
      const outfit = await getJson(`${url}/outfits/${id}`, bearer);
      if (!outfit) throw notFound('Ese outfit no existe.');
      const pieces = await Promise.all(
        outfit.garment_ids.map(async (garmentId) => {
          const garment = await getJson(`${url}/garments/${garmentId}`, bearer);
          if (!garment) throw invalid('Una prenda del outfit ya no existe.');
          return { garment, photo: await image(`/garments/${garmentId}`, bearer) };
        }),
      );
      return { look: await image(`/outfits/${id}`, bearer), pieces };
    },
  };
}
