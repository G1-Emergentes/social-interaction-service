// Same error body as the other Mirage services: { error: { code, message } }.
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const invalid = (message) => new ApiError(400, 'INVALID_ARGUMENT', message);
export const unauthenticated = () =>
  new ApiError(401, 'UNAUTHENTICATED', 'Token ausente, inválido o sesión rechazada.');
export const notFound = (message) => new ApiError(404, 'NOT_FOUND', message);
export const unavailable = (message) => new ApiError(503, 'SERVICE_UNAVAILABLE', message);
