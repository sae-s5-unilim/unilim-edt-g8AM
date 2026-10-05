import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable } from 'rxjs';

/**
 * Optimise la durée de vie du cache HTTP (en-tête Cache-Control) :
 * - Requêtes GET sur les ressources : cache privé avec durée de vie de 120s et revalidation en arrière-plan
 * - Requêtes sensibles (/auth/me, /health) : pas de cache
 * - Requêtes de mutation (POST, PUT, PATCH, DELETE) : no-store
 */
@Injectable()
export class CacheControlInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const method = req.method?.toUpperCase();
    const url = req.originalUrl || req.url || '';

    if (method === 'GET' || method === 'HEAD') {
      const isDynamicResource =
        url.includes('/promotions') ||
        url.includes('/groups') ||
        url.includes('/subgroups') ||
        url.includes('/years');

      const isNoCacheRequested =
        req.headers['cache-control']?.includes('no-cache') ||
        req.headers['pragma'] === 'no-cache' ||
        Boolean(req.query?._t);

      if (
        url.includes('/auth/me') ||
        url.includes('/health') ||
        isNoCacheRequested ||
        isDynamicResource
      ) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
      } else {
        res.setHeader('Cache-Control', 'private, max-age=120, stale-while-revalidate=300');
      }
    } else {
      res.setHeader('Cache-Control', 'no-store');
    }

    return next.handle();
  }
}
