import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { ApiError } from '@unilim-edt/shared';
import type { Response } from 'express';
import { Prisma } from '../../generated/prisma/client';

const STATUS_LABELS: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  500: 'Internal Server Error',
  501: 'Not Implemented',
  503: 'Service Unavailable',
};

const apiError = (statusCode: number, message: string): ApiError => ({
  statusCode,
  error: STATUS_LABELS[statusCode] ?? 'Error',
  message,
});

/**
 * Transforme toute erreur en réponse au format `ApiError` (voir `@unilim-edt/shared`).
 * Les erreurs inattendues sont journalisées côté serveur, mais le client ne reçoit
 * jamais la trace, le chemin d'un fichier ni le message technique d'origine.
 *
 * Les refus de la base (doublon, élément encore utilisé, élément introuvable) deviennent des
 * erreurs HTTP compréhensibles : un service n'a pas à les intercepter lui-même.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const body = this.toApiError(exception);
    response.status(body.statusCode).json(body);
  }

  toApiError(exception: unknown): ApiError {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const payload = exception.getResponse();
      const base = apiError(statusCode, exception.message);
      if (typeof payload === 'object' && payload !== null && 'details' in payload) {
        return { ...base, details: payload.details as ApiError['details'] };
      }
      return base;
    }

    const fromDatabase = this.fromDatabase(exception);
    if (fromDatabase) {
      return fromDatabase;
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    return apiError(HttpStatus.INTERNAL_SERVER_ERROR, 'Une erreur inattendue est survenue');
  }

  private fromDatabase(exception: unknown): ApiError | undefined {
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          return apiError(HttpStatus.CONFLICT, 'Cet élément existe déjà');
        case 'P2003':
          return apiError(
            HttpStatus.CONFLICT,
            'Opération impossible : cet élément est utilisé ailleurs, ou un élément lié est introuvable',
          );
        case 'P2025':
          return apiError(HttpStatus.NOT_FOUND, 'Élément introuvable');
      }
    }
    if (exception instanceof Error && /violates check constraint/i.test(exception.message)) {
      return apiError(HttpStatus.BAD_REQUEST, 'Données incohérentes, refusées par la base');
    }
    return undefined;
  }
}
