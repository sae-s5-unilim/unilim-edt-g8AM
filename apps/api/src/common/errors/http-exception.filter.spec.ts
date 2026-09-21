import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();

  it('garde le statut et le message d’une erreur HTTP', () => {
    expect(filter.toApiError(new NotFoundException('Salle introuvable'))).toEqual({
      statusCode: 404,
      error: 'Not Found',
      message: 'Salle introuvable',
    });
  });

  it('transmet le détail par champ des erreurs de validation', () => {
    const error = new BadRequestException({
      message: 'Données invalides',
      details: [{ path: 'name', message: 'Obligatoire' }],
    });
    expect(filter.toApiError(error)).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Données invalides',
      details: [{ path: 'name', message: 'Obligatoire' }],
    });
  });

  it('masque le contenu d’une erreur inattendue', () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const result = filter.toApiError(new Error('ECONNREFUSED /var/www/app/secret.ts:42'));
    expect(result.statusCode).toBe(500);
    expect(JSON.stringify(result)).not.toContain('secret.ts');
  });
});
