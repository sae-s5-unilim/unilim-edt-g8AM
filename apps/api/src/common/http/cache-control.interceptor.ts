import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable } from 'rxjs';

/**
 * Optimise la durée de vie du cache HTTP (en-tête Cache-Control) :
 * - Requêtes GET sur les ressources : cache privé avec durée de vie de 120s et revalidation en arrière-plan
 * - Requêtes sensibles (/auth/me, /health) : pas de cache
 * - Service des enseignants : pas de cache, la réponse dépend de la personne connectée (#389)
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
        url.includes('/auth/me') ||
        url.includes('/health') ||
        url.includes('/timetable-entries') ||
        url.includes('/slots') ||
        url.includes('/generations') ||
        url.includes('/weeks') ||
        url.includes('/planning') ||
        url.includes('/availabilities') ||
        url.includes('/stats') ||
        url.includes('/service');

      if (isDynamicResource) {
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
