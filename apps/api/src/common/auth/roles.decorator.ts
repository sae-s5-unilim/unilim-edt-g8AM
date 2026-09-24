import { SetMetadata } from '@nestjs/common';
import type { Role } from '../../generated/prisma/enums';

export const ROLES_KEY = 'roles';

/**
 * Réserve une route à certains rôles. Sans ce décorateur, toute personne connectée y a accès.
 *
 * Exemple : `@Roles('ADMIN')` sur une création, une modification ou une suppression.
 */
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
