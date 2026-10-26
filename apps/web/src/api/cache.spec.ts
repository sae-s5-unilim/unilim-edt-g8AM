import { describe, expect, it } from 'vitest';
import { ApiCacheManager } from './cache';

describe('ApiCacheManager.resolveTtl', () => {
  it('ne garde jamais le service, qui suit les cours placés', () => {
    const cache = new ApiCacheManager();
    expect(cache.resolveTtl('/years/1/service')).toEqual({ ttl: 0, persist: false });
    expect(cache.resolveTtl('/years/1/service?teachingId=3')).toEqual({ ttl: 0, persist: false });
  });

  it('garde toujours les années longtemps', () => {
    expect(new ApiCacheManager().resolveTtl('/years').persist).toBe(true);
  });
});
