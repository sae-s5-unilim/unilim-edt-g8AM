import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedUser, Login, PersonalPassword } from '@unilim-edt/shared';
import { mustChoosePassword } from '../../common/auth/personal-password';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { hashPassword, verifyPassword } from './password';

/** Même message quel que soit le problème : ne pas indiquer si le compte existe. */
const REFUSAL = 'Identifiant ou mot de passe incorrect.';

@Injectable()
export class AuthService {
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
    const user = await this.prisma.user.findUnique({ where: { username: input.username } });
    if (user === null) {
      throw new UnauthorizedException(REFUSAL);
    }

    const stored = user.passwordHash ?? user.temporaryPasswordHash;
    if (stored === null) {
      throw new UnauthorizedException(REFUSAL);
    }
    if (!(await verifyPassword(input.password, stored))) {
      throw new UnauthorizedException(REFUSAL);
    }

    return this.describe(user);
  }

  /** Remplace le mot de passe provisoire par celui que la personne choisit. */
  async setPersonalPassword(userId: number, input: PersonalPassword): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await hashPassword(input.password),
        // Le mot de passe provisoire ne sert plus à rien une fois le choix fait.
        temporaryPasswordHash: null,
      },
    });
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
