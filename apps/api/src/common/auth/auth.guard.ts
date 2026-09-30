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
import { readCookie, readSessionValue, SESSION_COOKIE } from '../../modules/auth/session';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedRequest, CurrentUser } from './current-user';
import { mustChoosePassword } from './personal-password';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ROLES_KEY } from './roles.decorator';

/**
 * Garde globale : toute route est fermée tant qu'elle n'est pas marquée `@Public()`.
 * Un oubli laisse donc la route fermée, jamais ouverte. Les rôles exigés par `@Roles()` sont
 * vérifiés ensuite.
 *
 * L'utilisateur vient du cookie de session. À défaut, et en développement seulement, `DEV_USER`
 * désigne un compte considéré comme connecté : c'est ce qui permet de travailler sur un écran
 * sans se reconnecter à chaque redémarrage. Une vraie session prend toujours le dessus.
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
    const user = await this.resolveUser(request);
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

  private async resolveUser(request: AuthenticatedRequest): Promise<CurrentUser | null> {
    const sessionCookie = readCookie(request, SESSION_COOKIE);
    const session = readSessionValue(sessionCookie, this.env.SESSION_SECRET);
    // Un cookie présent mais invalide doit rester refusé : ne pas repasser sur DEV_USER,
    // sinon une session révoquée serait immédiatement remplacée par la session de développement.
    if (sessionCookie !== undefined) {
      return session === null ? null : this.load({ id: session.userId }, session.sessionVersion);
    }
    if (this.env.DEV_USER) {
      return this.load({ username: this.env.DEV_USER });
    }
    return null;
  }

  /** Charge l'utilisateur sans jamais faire sortir ses empreintes de mots de passe. */
  private async load(
    where: { id: number } | { username: string },
    sessionVersion?: number,
  ): Promise<CurrentUser | null> {
    const user = await this.prisma.user.findUnique({ where });
    if (user === null) {
      return null;
    }
    if (sessionVersion !== undefined && sessionVersion !== user.sessionVersion) {
      return null;
    }
    // Les empreintes restent ici : elles ne sortent jamais de la garde.
    const { passwordHash, temporaryPasswordHash, sessionVersion: _sessionVersion, ...rest } = user;
    void temporaryPasswordHash;
    void _sessionVersion;
    return {
      ...rest,
      mustChoosePassword: mustChoosePassword({ username: user.username, passwordHash }),
    };
  }
}
