import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Ouvre une route sans connexion. À utiliser rarement : chaque usage doit se justifier
 * en relecture de PR (santé du service, page de connexion…).
 */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);
