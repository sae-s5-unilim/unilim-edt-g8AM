import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type {
  AuthenticatedUser,
  ChangePassword,
  Login,
  PersonalPassword,
} from '@unilim-edt/shared';
import { mustChoosePassword } from '../../common/auth/personal-password';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { hashPassword, verifyPassword } from './password';

/** Même message quel que soit le problème : ne pas indiquer si le compte existe. */
const REFUSAL = 'Identifiant ou mot de passe incorrect.';
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_DURATION_MS = 15 * 60 * 1000;
const lockedMessage = (lockedUntil: number): string => {
  const minutes = Math.max(1, Math.ceil((lockedUntil - Date.now()) / 60_000));
  return `Vous avez atteint le nombre d'essais maximum. Veuillez réessayer dans ${minutes} minutes.`;
};

type LoginAttempt = {
  count: number;
  lockedUntil: number;
};

@Injectable()
export class AuthService {
  private readonly loginAttempts = new Map<string, LoginAttempt>();

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /**
   * Vérifie l'identifiant et le mot de passe.
   *
   * Comme avant : le mot de passe personnel prime quand il existe ; sinon c'est le mot de passe
   * posé à la création du compte qui est vérifié. Un compte sans aucun mot de passe ne peut pas
   * se connecter — c'était la faille #16.
   */
  async login(input: Login): Promise<AuthenticatedUser> {
    const attempt = this.loginAttempts.get(input.username);
    if (attempt !== undefined && attempt.lockedUntil > Date.now()) {
      throw new UnauthorizedException(lockedMessage(attempt.lockedUntil));
    }

    const user = await this.prisma.user.findUnique({ where: { username: input.username } });
    if (user === null) {
      this.registerFailedLogin(input.username);
      throw new UnauthorizedException(REFUSAL);
    }

    const stored = user.passwordHash ?? user.temporaryPasswordHash;
    if (stored === null) {
      this.registerFailedLogin(input.username);
      throw new UnauthorizedException(REFUSAL);
    }
    if (!(await verifyPassword(input.password, stored))) {
      this.registerFailedLogin(input.username);
      throw new UnauthorizedException(REFUSAL);
    }

    this.loginAttempts.delete(input.username);
    return this.describe(user);
  }

  private registerFailedLogin(username: string): void {
    const previous = this.loginAttempts.get(username);
    const count = (previous?.count ?? 0) + 1;
    this.loginAttempts.set(username, {
      count,
      lockedUntil:
        count >= MAX_LOGIN_ATTEMPTS
          ? Date.now() + LOGIN_LOCK_DURATION_MS
          : (previous?.lockedUntil ?? 0),
    });
  }

  /** Remplace le mot de passe provisoire par celui que la personne choisit. */
  async setPersonalPassword(userId: number, input: PersonalPassword): Promise<number> {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await hashPassword(input.password),
        // Le mot de passe provisoire ne sert plus à rien une fois le choix fait.
        temporaryPasswordHash: null,
        sessionVersion: { increment: 1 },
      },
      select: { sessionVersion: true },
    });
    return updated.sessionVersion;
  }

  async changePassword(userId: number, input: ChangePassword): Promise<number> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    const stored = user?.passwordHash ?? user?.temporaryPasswordHash;
    if (
      stored === undefined ||
      stored === null ||
      !(await verifyPassword(input.currentPassword, stored))
    ) {
      throw new UnauthorizedException('Le mot de passe actuel est incorrect.');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await hashPassword(input.password),
        temporaryPasswordHash: null,
        sessionVersion: { increment: 1 },
      },
      select: { sessionVersion: true },
    });
    return updated.sessionVersion;
  }

  async getSessionVersion(userId: number): Promise<number> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { sessionVersion: true },
    });
    return user?.sessionVersion ?? 0;
  }

  describe(user: {
    id: number;
    username: string;
    email: string;
    firstName: string;
    lastName: string;
    acronym: string;
    role: AuthenticatedUser['role'];
    passwordHash: string | null;
  }): AuthenticatedUser {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      acronym: user.acronym,
      role: user.role,
      mustChoosePassword: mustChoosePassword(user),
    };
  }

  /** Les cookies ne sont marqués « Secure » qu'en production, où tout passe par HTTPS. */
  get secureCookies(): boolean {
    return this.env.NODE_ENV === 'production';
  }

  get sessionSecret(): string {
    return this.env.SESSION_SECRET;
  }
}
