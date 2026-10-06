import { BadRequestException, type PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';

/**
 * Valide une donnée reçue (corps, paramètre, query) avec un schéma Zod.
 * Les schémas vivent dans `@unilim-edt/shared` pour être réutilisés par les formulaires du front.
 *
 * Exemple : `@Body(new ZodValidationPipe(roomSchema)) body: Room`
 */
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) {
      return result.data;
    }
    throw new BadRequestException({
      message: 'Données invalides',
      details: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
}
