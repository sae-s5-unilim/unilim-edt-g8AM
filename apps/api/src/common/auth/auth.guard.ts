import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from './public.decorator';

/**
 * Garde globale : toute route est fermée tant qu'elle n'est pas marquée `@Public()`.
 * Un oubli laisse donc la route fermée, jamais ouverte.
 *
 * La vérification de la session sera branchée ici par l'axe « Auth et utilisateurs ».
 * D'ici là, seules les routes publiques répondent.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    throw new UnauthorizedException('Connexion requise');
  }
}
