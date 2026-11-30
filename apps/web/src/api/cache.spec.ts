import { describe, expect, it } from 'vitest';
import { ApiCacheManager } from './cache';

describe('ApiCacheManager.resolveTtl', () => {
  it('ne garde jamais l’export des heures dues, qui suit les semaines réalisées', () => {
    const cache = new ApiCacheManager();
    expect(cache.resolveTtl('/years/1/teacher-hours')).toEqual({ ttl: 0, persist: false });
    expect(cache.resolveTtl('/years/1/teacher-hours?weekIds=3')).toEqual({
      ttl: 0,
      persist: false,
    });
    // Le reste des lectures d'une année garde son cache
    expect(cache.resolveTtl('/years/1/weeks').ttl).toBeGreaterThan(0);
  });

  it('ne garde jamais le service, qui suit les cours placés', () => {
    const cache = new ApiCacheManager();
    expect(cache.resolveTtl('/years/1/service')).toEqual({ ttl: 0, persist: false });
    expect(cache.resolveTtl('/years/1/service?teachingId=3')).toEqual({ ttl: 0, persist: false });
  });

  it('garde toujours les années longtemps', () => {
    expect(new ApiCacheManager().resolveTtl('/years').persist).toBe(true);
  });

  it("ne garde jamais l'état d'une génération, relu pendant le calcul", () => {
    expect(new ApiCacheManager().resolveTtl('/generations/12')).toEqual({ ttl: 0, persist: false });
  });
});

describe('ApiCacheManager.invalidateOnMutation', () => {
  const response = { data: [], status: 200, statusText: 'OK', headers: {}, config: {} } as never;

  it('oublie enseignants et service après une catégorie ou un ajustement d’heures', () => {
    for (const url of ['/teacher-categories/3', '/service-adjustments/12']) {
      const cache = new ApiCacheManager();
      cache.set('/years/1/teachers', response, 60_000);
      cache.set('/teacher-categories', response, 60_000);
      cache.set('/teachings/2', response, 60_000);
      cache.invalidateOnMutation(url, 'delete');
      expect(cache.get('/years/1/teachers')).toBeNull();
      expect(cache.get('/teacher-categories')).toBeNull();
      expect(cache.get('/teachings/2')).not.toBeNull();
    }
  });
});
