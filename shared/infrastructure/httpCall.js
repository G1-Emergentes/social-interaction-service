import { unavailable } from '../application/errors.js';

export async function call(url, options = {}) {
  try {
    return await fetch(url, { signal: AbortSignal.timeout(20_000), ...options });
  } catch {
    throw unavailable('Dependencia temporalmente no disponible.');
  }
}
