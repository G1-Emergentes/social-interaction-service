import { text } from '../../../shared/domain/validation.js';

export const commentBody = (value) => text(value, 'body', 300, { required: true });
