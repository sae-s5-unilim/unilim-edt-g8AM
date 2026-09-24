import { BadRequestException, ParseIntPipe } from '@nestjs/common';

/** Identifiant numérique dans l'URL : `@Param('id', IdPipe) id: number`. */
export const IdPipe = new ParseIntPipe({
  exceptionFactory: () => new BadRequestException("Identifiant invalide dans l'adresse"),
});
