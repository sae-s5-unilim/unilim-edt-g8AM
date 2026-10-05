import type {
  AxiosAdapter,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
  RawAxiosResponseHeaders,
} from 'axios';

export interface CacheEntry<T = unknown> {
  data: T;
  status: number;
  statusText: string;
  headers: RawAxiosResponseHeaders | Record<string, string>;
  timestamp: number;
  ttl: number;
}

export interface CacheRule {
  pattern: RegExp | string;
  /** Durée de vie en millisecondes */
  ttl: number;
  /** Stockage persistant dans sessionStorage pour survivre au rechargement de page */
  persist?: boolean;
}

/**
 * Configuration des durées de vie du cache (TTL) adaptées à chaque partie du domaine :
 * - Données quasi-statiques (libellés, années, styles, rôles)  15 à 30 minutes
 * - Données de structure (promotions, groupes, sous-groupes, salles, utilisateurs)  5 minutes
 * - Données opérationnelles (enseignants, enseignements, plannings, emplois du temps)  2 minutes
 * - Générations de solveur actives  30 secondes
 * - Défaut pour toute autre requête GET  2 minutes
 */
export const DEFAULT_CACHE_RULES: CacheRule[] = [
  // Données de configuration et référentiels stables
  { pattern: /^\/labels(\/|$|\?)/, ttl: 15 * 60 * 1000, persist: true },
  { pattern: /^\/years(\/|$|\?)/, ttl: 15 * 60 * 1000, persist: true },
  { pattern: /^\/course-type-styles(\/|$|\?)/, ttl: 30 * 60 * 1000, persist: true },
  { pattern: /^\/roles(\/|$|\?)/, ttl: 30 * 60 * 1000, persist: true },

  // Données de structure
  { pattern: /^\/promotions(\/|$|\?)/, ttl: 0 },
  { pattern: /^\/groups(\/|$|\?)/, ttl: 0 },
  { pattern: /^\/subgroups(\/|$|\?)/, ttl: 0 },
  { pattern: /^\/rooms(\/|$|\?)/, ttl: 5 * 60 * 1000 },
  { pattern: /^\/users(\/|$|\?)/, ttl: 5 * 60 * 1000 },

  // Données opérationnelles
  { pattern: /^\/teachers(\/|$|\?)/, ttl: 2 * 60 * 1000 },
  { pattern: /^\/teachings(\/|$|\?)/, ttl: 2 * 60 * 1000 },
  { pattern: /^\/timetable-entries(\/|$|\?)/, ttl: 2 * 60 * 1000 },
  { pattern: /^\/generations(\/|$|\?)/, ttl: 30 * 1000 },
];

export const DEFAULT_TTL = 2 * 60 * 1000; // 2 minutes par défaut

const STORAGE_PREFIX = 'edt_api_cache_';

export class ApiCacheManager {
  private memoryCache = new Map<string, CacheEntry>();
  private inFlightRequests = new Map<string, Promise<AxiosResponse>>();
  private rules: CacheRule[];

  constructor(rules: CacheRule[] = DEFAULT_CACHE_RULES) {
    this.rules = rules;
    this.hydrateFromStorage();
  }

  /**
   * Recharge le cache persistant depuis sessionStorage (s'il existe).
   */
  private hydrateFromStorage(): void {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    try {
      const now = Date.now();
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const key = window.sessionStorage.key(i);
        if (key && key.startsWith(STORAGE_PREFIX)) {
          const raw = window.sessionStorage.getItem(key);
          if (raw) {
            const entry = JSON.parse(raw) as CacheEntry;
            if (now - entry.timestamp < entry.ttl) {
              const cacheKey = key.slice(STORAGE_PREFIX.length);
              this.memoryCache.set(cacheKey, entry);
            } else {
              window.sessionStorage.removeItem(key);
            }
          }
        }
      }
    } catch {
      // Ignorer si sessionStorage indisponible ou corrompu
    }
  }

  /**
   * Construit une clé de cache stable à partir de la configuration Axios.
   */
  public generateKey(config: AxiosRequestConfig): string {
    const method = (config.method || 'get').toLowerCase();
    const url = config.url || '';
    const params = config.params ? JSON.stringify(config.params) : '';
    return `${method}:${url}:${params}`;
  }

  /**
   * Détermine la durée de vie (TTL) en millisecondes pour une URL donnée.
   */
  public resolveTtl(url: string): { ttl: number; persist: boolean } {
    const cleanUrl = url.startsWith('/') ? url : `/${url}`;
    for (const rule of this.rules) {
      if (typeof rule.pattern === 'string') {
        if (cleanUrl.startsWith(rule.pattern)) {
          return { ttl: rule.ttl, persist: !!rule.persist };
        }
      } else if (rule.pattern.test(cleanUrl)) {
        return { ttl: rule.ttl, persist: !!rule.persist };
      }
    }
    return { ttl: DEFAULT_TTL, persist: false };
  }

  /**
   * Récupère une entrée du cache si elle est présente et non expirée.
   */
  public get<T = unknown>(key: string): CacheEntry<T> | null {
    const entry = this.memoryCache.get(key) as CacheEntry<T> | undefined;
    if (!entry) return null;

    const isExpired = Date.now() - entry.timestamp > entry.ttl;
    if (isExpired) {
      this.memoryCache.delete(key);
      this.removeFromStorage(key);
      return null;
    }

    return entry;
  }

  /**
   * Enregistre une réponse en cache avec sa durée de vie.
   */
  public set<T = unknown>(
    key: string,
    response: AxiosResponse<T>,
    ttl: number,
    persist = false,
  ): void {
    const entry: CacheEntry<T> = {
      data: response.data,
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      timestamp: Date.now(),
      ttl,
    };

    this.memoryCache.set(key, entry);

    if (persist && typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(entry));
      } catch {
        // En cas de dépassement de quota, on ignore
      }
    }
  }

  private removeFromStorage(key: string): void {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      } catch {
        // Ignorer
      }
    }
  }

  /**
   * Gestion de la déduplication des requêtes en cours de vol (in-flight).
   */
  public getInFlight(key: string): Promise<AxiosResponse> | undefined {
    return this.inFlightRequests.get(key);
  }

  public setInFlight(key: string, promise: Promise<AxiosResponse>): void {
    this.inFlightRequests.set(key, promise);
  }

  public removeInFlight(key: string): void {
    this.inFlightRequests.delete(key);
  }

  /**
   * Invalide les entrées dont la clé correspond au motif donné.
   */
  public invalidate(pattern: string | RegExp): number {
    let count = 0;
    const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;

    for (const key of Array.from(this.memoryCache.keys())) {
      if (regex.test(key)) {
        this.memoryCache.delete(key);
        this.removeFromStorage(key);
        count++;
      }
    }

    for (const key of Array.from(this.inFlightRequests.keys())) {
      if (regex.test(key)) {
        this.inFlightRequests.delete(key);
      }
    }

    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const toRemove: string[] = [];
        for (let i = 0; i < window.sessionStorage.length; i++) {
          const sKey = window.sessionStorage.key(i);
          if (sKey && sKey.startsWith(STORAGE_PREFIX)) {
            const rawKey = sKey.slice(STORAGE_PREFIX.length);
            if (regex.test(rawKey)) {
              toRemove.push(sKey);
            }
          }
        }
        for (const k of toRemove) {
          window.sessionStorage.removeItem(k);
        }
      } catch {
        // Ignorer
      }
    }

    return count;
  }

  /**
   * Invalide automatiquement les caches associés lors des mutations (POST, PUT, PATCH, DELETE).
   */
  public invalidateOnMutation(url: string, _method: string): void {
    const rawUrl = url.startsWith('/') ? url : `/${url}`;
    const cleanUrl = rawUrl.replace(/^\/api\/?/, '/');

    if (/^\/labels(\/|$|\?)/.test(cleanUrl)) {
      this.invalidate(/labels/);
    } else if (/^\/years(\/|$|\?)/.test(cleanUrl)) {
      this.invalidate(/years/);
      this.invalidate(/promotions/);
      this.invalidate(/teachers/);
      this.invalidate(/teachings/);
    } else if (/(promotions|groups|subgroups)/.test(cleanUrl)) {
      this.invalidate(/promotions/);
      this.invalidate(/groups/);
      this.invalidate(/subgroups/);
      this.invalidate(/years/);
    } else if (/(teachers|teacher-availabilities)/.test(cleanUrl)) {
      this.invalidate(/teachers/);
      this.invalidate(/years.*teachers/);
      this.invalidate(/teachings.*teachers/);
    } else if (/teachings/.test(cleanUrl)) {
      this.invalidate(/teachings/);
      this.invalidate(/years.*teachings/);
      this.invalidate(/planning/);
    } else if (/(rooms|room-availabilities)/.test(cleanUrl)) {
      this.invalidate(/rooms/);
    } else if (/users/.test(cleanUrl)) {
      this.invalidate(/users/);
      this.invalidate(/teachers/);
    } else if (/(timetable-entries|slots|generations)/.test(cleanUrl)) {
      this.invalidate(/timetable-entries/);
      this.invalidate(/planning/);
      this.invalidate(/generations/);
      this.invalidate(/stats/);
    } else {
      // Invalidation générique par préfixe
      const prefix = cleanUrl.split('/').filter(Boolean)[0];
      if (prefix) {
        this.invalidate(new RegExp(prefix));
      }
    }
  }

  /**
   * Vide l'intégralité du cache.
   */
  public clear(): void {
    this.memoryCache.clear();
    this.inFlightRequests.clear();
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < window.sessionStorage.length; i++) {
          const key = window.sessionStorage.key(i);
          if (key && key.startsWith(STORAGE_PREFIX)) {
            keysToRemove.push(key);
          }
        }
        for (const key of keysToRemove) {
          window.sessionStorage.removeItem(key);
        }
      } catch {
        // Ignorer
      }
    }
  }
}

export const apiCache = new ApiCacheManager();

export interface CustomCacheConfig {
  /** Activer ou désactiver le cache pour cette requête */
  cache?: boolean | { ttl?: number; forceRefresh?: boolean };
  forceRefresh?: boolean;
}

declare module 'axios' {
  export interface AxiosRequestConfig {
    cache?: boolean | { ttl?: number; forceRefresh?: boolean };
    forceRefresh?: boolean;
  }
}

/**
 * Crée un adaptateur Axios enrichi de cache intelligent et déduplication des requêtes concurrentes.
 */
export function createCacheAdapter(defaultAdapter: AxiosAdapter): AxiosAdapter {
  return async function cacheAdapter(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
    const method = (config.method || 'get').toLowerCase();

    // 1. Les requêtes de mutation (POST, PUT, PATCH, DELETE) contournent le cache
    if (method !== 'get' && method !== 'head') {
      const response = await defaultAdapter(config);
      // Invalidation automatique des entrées de cache impactées par la mutation
      apiCache.invalidateOnMutation(config.url || '', method);
      return response;
    }

    const customConfig = config as InternalAxiosRequestConfig & CustomCacheConfig;
    const cacheOption = customConfig.cache;
    const forceRefresh =
      customConfig.forceRefresh === true ||
      (typeof cacheOption === 'object' && cacheOption?.forceRefresh === true);

    // 2. Si le cache est explicitement désactivé ou forcé à rafraîchir
    if (cacheOption === false || forceRefresh) {
      if (!config.headers) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        config.headers = {} as any;
      }
      config.headers['Cache-Control'] = 'no-cache';
      config.headers['Pragma'] = 'no-cache';
      config.params = { ...config.params, _t: Date.now() };

      const baseKey = apiCache.generateKey({
        ...config,
        params: config.params ? { ...config.params, _t: undefined } : undefined,
      });
      apiCache.removeInFlight(baseKey);

      const response = await defaultAdapter(config);
      const resolved = apiCache.resolveTtl(config.url || '');
      if (resolved.ttl > 0) {
        apiCache.set(baseKey, response, resolved.ttl, resolved.persist);
      }
      return response;
    }

    const cacheKey = apiCache.generateKey(config);

    // 3. Vérification du cache mémoire ou persistant (si non forcé)
    if (!forceRefresh) {
      const cached = apiCache.get(cacheKey);
      if (cached) {
        return {
          data: cached.data,
          status: cached.status,
          statusText: cached.statusText,
          headers: cached.headers as RawAxiosResponseHeaders,
          config,
          request: {},
        };
      }
    }

    // 4. Déduplication des requêtes identiques en vol (in-flight request coalescing)
    const inFlight = apiCache.getInFlight(cacheKey);
    if (inFlight) {
      return inFlight;
    }

    // 5. Exécution de la requête réseau avec enregistrement de la promesse en vol
    const networkPromise = (async () => {
      try {
        const response = await defaultAdapter(config);
        const resolved = apiCache.resolveTtl(config.url || '');
        const ttl =
          typeof cacheOption === 'object' && typeof cacheOption?.ttl === 'number'
            ? cacheOption.ttl
            : resolved.ttl;

        apiCache.set(cacheKey, response, ttl, resolved.persist);
        return response;
      } finally {
        apiCache.removeInFlight(cacheKey);
      }
    })();

    apiCache.setInFlight(cacheKey, networkPromise);
    return networkPromise;
  };
}
