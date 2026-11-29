import { invalid } from '../../../shared/application/errors.js';

const MAX_BYTES = 8 * 1024 * 1024;

/** The real type of a photo from its first bytes; null when it is not JPEG, PNG or WebP. */
export function imageType(bytes) {
  if (bytes?.[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes?.length > 8 && bytes.readUInt32BE(0) === 0x89504e47) return 'image/png';
  if (bytes?.length > 12 && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

export function image(bytes) {
  const type = imageType(bytes);
  if (!type || bytes.length > MAX_BYTES) throw invalid('La foto debe ser JPG, PNG o WebP de hasta 8 MB.');
  return { bytes, type };
}
