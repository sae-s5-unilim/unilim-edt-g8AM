import { describe, expect, it } from 'vitest';
import { apiErrorSchema } from './errors.js';

describe('apiErrorSchema', () => {
  it('accepte une erreur simple', () => {
    const result = apiErrorSchema.safeParse({
      statusCode: 404,
      error: 'Not Found',
      message: 'Salle introuvable',
    });
    expect(result.success).toBe(true);
  });

  it('refuse une erreur sans message', () => {
    const result = apiErrorSchema.safeParse({ statusCode: 500, error: 'Internal Server Error' });
    expect(result.success).toBe(false);
  });
});
