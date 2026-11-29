import { invalid, notFound, unauthenticated, unavailable } from '../../shared/application/errors.js';
import { call } from '../../shared/infrastructure/httpCall.js';

/** The shared outfit, its pieces and photos, read with the author's token (so only their own). */
export class DigitalClosetOutfitSource {
  constructor(url) {
    this.url = url;
  }

  async #json(path, bearer) {
    const response = await call(this.url + path, { headers: { Authorization: bearer } });
    if (response.status === 401 || response.status === 403) throw unauthenticated();
    if (response.status === 404) return null;
    if (!response.ok) throw unavailable('Dependencia temporalmente no disponible.');
    return response.json();
  }

  async #image(path, bearer) {
    const access = await this.#json(`${path}/image-access`, bearer).catch((error) => {
      if (error.status === 401) throw error;
      return null;
    });
    if (!access?.url) return null;
    const response = await call(access.url);
    if (!response.ok) throw unavailable('No se pudo leer la foto del closet.');
    return Buffer.from(await response.arrayBuffer());
  }

  async outfit(id, bearer) {
    const outfit = await this.#json(`/outfits/${id}`, bearer);
    if (!outfit) throw notFound('Ese outfit no existe.');
    const pieces = await Promise.all(
      outfit.garment_ids.map(async (garmentId) => {
        const garment = await this.#json(`/garments/${garmentId}`, bearer);
        if (!garment) throw invalid('Una prenda del outfit ya no existe.');
        return { garment, photo: await this.#image(`/garments/${garmentId}`, bearer) };
      }),
    );
    return { look: await this.#image(`/outfits/${id}`, bearer), pieces };
  }
}
