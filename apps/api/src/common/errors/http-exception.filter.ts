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

const STATUS_LABELS: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

/**
 * Transforme toute erreur en réponse au format `ApiError` (voir `@unilim-edt/shared`).
 * Les erreurs inattendues sont journalisées côté serveur, mais le client ne reçoit
 * jamais la trace, le chemin d'un fichier ni le message technique d'origine.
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
      const base: ApiError = {
        statusCode,
        error: STATUS_LABELS[statusCode] ?? 'Error',
        message: exception.message,
      };
      if (typeof payload === 'object' && payload !== null && 'details' in payload) {
        return { ...base, details: payload.details as ApiError['details'] };
      }
      return base;
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'Une erreur inattendue est survenue',
    };
  }
}
