import { ApiError, unavailable } from '../application/errors.js';
import { call } from './httpCall.js';

const BUCKET = 'social-images';

/** REST access to the Social Supabase project: tables, functions and the private bucket. */
export function supabaseClient(url, secretKey) {
  const base = url.replace(/\/$/, '');

  async function request(path, { method = 'GET', body, headers = {} } = {}) {
    const json = body !== undefined && !(body instanceof Uint8Array);
    const response = await call(base + path, {
      method,
      headers: {
        apikey: secretKey,
        // Legacy keys are JWTs and also go as bearer; the new sb_secret_ keys must not.
        ...(secretKey.startsWith('sb_') ? {} : { Authorization: `Bearer ${secretKey}` }),
        ...(json ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: json ? JSON.stringify(body) : body,
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (response.ok) return data;
    if (data?.code === '23505') throw new ApiError(409, 'CONFLICT', 'Ya existe.');
    if (data?.code === '23503') throw new ApiError(404, 'NOT_FOUND', 'No existe.');
    if (data?.code === '23514') throw new ApiError(400, 'INVALID_ARGUMENT', 'Datos inválidos.');
    console.error('Supabase', method, path.split('?')[0], response.status, data?.code ?? data?.message);
    throw unavailable('La base de datos social no respondió.');
  }

  const query = (filters) => new URLSearchParams(filters).toString();

  return {
    rpc: (name, args) => request(`/rest/v1/rpc/${name}`, { method: 'POST', body: args }),
    select: (table, filters) => request(`/rest/v1/${table}?${query(filters)}`),
    insert: (table, row, { ignoreDuplicates = false } = {}) =>
      request(`/rest/v1/${table}`, {
        method: 'POST',
        body: row,
        headers: {
          Prefer: `return=representation${ignoreDuplicates ? ',resolution=ignore-duplicates' : ''}`,
        },
      }),
    update: (table, filters, changes) =>
      request(`/rest/v1/${table}?${query(filters)}`, {
        method: 'PATCH',
        body: changes,
        headers: { Prefer: 'return=representation' },
      }),
    remove: (table, filters) => request(`/rest/v1/${table}?${query(filters)}`, { method: 'DELETE' }),
    upload: (path, bytes, contentType) =>
      request(`/storage/v1/object/${BUCKET}/${path}`, {
        method: 'POST',
        body: bytes,
        headers: { 'Content-Type': contentType },
      }),
    /** Map of path -> temporary URL. */
    async sign(paths) {
      if (paths.length === 0) return new Map();
      const signed = await request(`/storage/v1/object/sign/${BUCKET}`, {
        method: 'POST',
        body: { expiresIn: 3600, paths },
      });
      return new Map(signed.map((s) => [s.path, s.signedURL ? `${base}/storage/v1${s.signedURL}` : null]));
    },
  };
}
