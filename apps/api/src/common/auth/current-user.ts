import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { User } from '../../generated/prisma/client';

/**
 * Utilisateur connecté, tel que l'API le connaît : jamais ses empreintes de mots de passe,
 * mais l'information de savoir s'il doit encore choisir son mot de passe personnel.
 */
export type CurrentUser = Omit<
  User,
  'passwordHash' | 'temporaryPasswordHash' | 'sessionVersion'
> & {
  mustChoosePassword: boolean;
};

/** Requête après passage de la garde d'authentification. */
export type AuthenticatedRequest = Request & { user?: CurrentUser };

/** Injecte l'utilisateur connecté dans un paramètre de contrôleur : `@Me() me: CurrentUser`. */
export const Me = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<AuthenticatedRequest>().user;
});
