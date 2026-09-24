import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import type { Role } from '../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedRequest, CurrentUser } from './current-user';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ROLES_KEY } from './roles.decorator';

/**
 * Garde globale : toute route est fermée tant qu'elle n'est pas marquée `@Public()`.
 * Un oubli laisse donc la route fermée, jamais ouverte. Les rôles exigés par `@Roles()` sont
 * vérifiés ensuite.
 *
 * AUTHENTIFICATION BOUCHONNÉE : l'utilisateur connecté est celui désigné par la variable
 * `DEV_USER` (son identifiant). L'axe « Auth et utilisateurs » remplacera `resolveUser` par
 * la lecture d'une vraie session ; le reste de la garde ne change pas.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, targets)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = await this.resolveUser();
    if (!user) {
      throw new UnauthorizedException('Connexion requise');
    }
    request.user = user;

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (roles && !roles.includes(user.role)) {
      throw new ForbiddenException('Accès refusé : droits insuffisants');
    }
    return true;
  }

  private async resolveUser(): Promise<CurrentUser | null> {
    if (!this.env.DEV_USER) {
      return null;
    }
    return this.prisma.user.findUnique({
      where: { username: this.env.DEV_USER },
      omit: { passwordHash: true, temporaryPasswordHash: true },
    });
  }
}
