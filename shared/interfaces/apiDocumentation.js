// Swagger UI, served like the other Mirage services.
import { fileURLToPath } from 'node:url';

const docs = fileURLToPath(new URL('../../docs/', import.meta.url));
const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'",
};

export function apiDocumentation(app) {
  // Only documentation files are exposed; the project folder is never a static root.
  const files = {
    '/openapi.json': 'openapi.json',
    '/docs/swagger-ui.css': 'swagger-ui.css',
    '/docs/swagger-ui-bundle.js': 'swagger-ui-bundle.js',
    '/docs/swagger-initializer.js': 'swagger-initializer.js',
  };
  for (const route of ['/docs', '/swagger']) files[route] = 'index.html';
  for (const [route, file] of Object.entries(files)) {
    app.get(route, (_req, res) => res.set(HEADERS).sendFile(file, { root: docs, cacheControl: false }));
  }
}
