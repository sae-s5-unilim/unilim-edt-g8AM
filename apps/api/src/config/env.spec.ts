import { describe, expect, it } from 'vitest';
import { loadEnv } from './env';

/** Le strict nécessaire pour démarrer : une base et de quoi signer les sessions. */
const minimal = {
  DATABASE_URL: 'postgresql://edt:secret@localhost:5432/edt',
  SESSION_SECRET: 'une-cle-de-test-assez-longue-pour-passer',
};

describe('loadEnv', () => {
  it('applique les valeurs par défaut', () => {
    const env = loadEnv(minimal);
    expect(env.API_PORT).toBe(3000);
    expect(env.NODE_ENV).toBe('development');
  });

  it('refuse de démarrer sans DATABASE_URL', () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL/);
  });

  it('refuse de démarrer sans clé de signature des sessions', () => {
    expect(() => loadEnv({ DATABASE_URL: minimal.DATABASE_URL })).toThrow(/SESSION_SECRET/);
  });

  it('refuse une clé de signature trop courte', () => {
    expect(() => loadEnv({ ...minimal, SESSION_SECRET: 'trop-court' })).toThrow(/SESSION_SECRET/);
  });

  it('refuse une base qui n’est pas PostgreSQL', () => {
    expect(() => loadEnv({ ...minimal, DATABASE_URL: 'mysql://root@localhost:3306/edt' })).toThrow(
      /DATABASE_URL/,
    );
  });
});
