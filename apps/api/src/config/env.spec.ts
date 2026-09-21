import { describe, expect, it } from 'vitest';
import { loadEnv } from './env';

describe('loadEnv', () => {
  it('applique les valeurs par défaut', () => {
    const env = loadEnv({ DATABASE_URL: 'postgresql://edt:secret@localhost:5432/edt' });
    expect(env.API_PORT).toBe(3000);
    expect(env.NODE_ENV).toBe('development');
  });

  it('refuse de démarrer sans DATABASE_URL', () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL/);
  });

  it('refuse une base qui n’est pas PostgreSQL', () => {
    expect(() => loadEnv({ DATABASE_URL: 'mysql://root@localhost:3306/edt' })).toThrow(
      /DATABASE_URL/,
    );
  });
});
