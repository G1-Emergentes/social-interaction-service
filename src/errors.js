// Same error body as the other Mirage services: { error: { code, message } }.
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const invalid = (message) => new ApiError(400, 'INVALID_ARGUMENT', message);
export const notFound = (message) => new ApiError(404, 'NOT_FOUND', message);
export const unavailable = (message) => new ApiError(503, 'SERVICE_UNAVAILABLE', message);

export async function call(url, options = {}) {
  try {
    return await fetch(url, { signal: AbortSignal.timeout(20_000), ...options });
  } catch {
    throw unavailable('Dependencia temporalmente no disponible.');
  }
}
