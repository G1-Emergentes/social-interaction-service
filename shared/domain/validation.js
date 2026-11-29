// Value rules every aggregate uses.
import { invalid } from '../application/errors.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uuid(value) {
  if (!UUID.test(value ?? '')) throw invalid('Identificador inválido.');
  return value.toLowerCase();
}

export function text(value, name, max, { required = false } = {}) {
  if (value !== undefined && value !== null && typeof value !== 'string') throw invalid(`${name} debe ser texto.`);
  const trimmed = (value ?? '').trim();
  if (trimmed.length > max) throw invalid(`${name} admite ${max} caracteres.`);
  if (required && !trimmed) throw invalid(`${name} es obligatorio.`);
  return trimmed;
}
