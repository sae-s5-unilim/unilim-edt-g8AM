import { Body, Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import {
  loginSchema,
  changePasswordSchema,
  personalPasswordSchema,
  type AuthenticatedUser,
  type ChangePassword,
  type Login,
  type PersonalPassword,
} from '@unilim-edt/shared';
import type { Response } from 'express';
import { type CurrentUser, Me } from '../../common/auth/current-user';
import { Public } from '../../common/auth/public.decorator';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { AuthService } from './auth.service';
import { clearSessionCookie, createSessionValue, setSessionCookie } from './session';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Utilisateur connecté. */
  @Get('me')
  me(@Me() me: CurrentUser): AuthenticatedUser {
    return {
      id: me.id,
      username: me.username,
      email: me.email,
      firstName: me.firstName,
      lastName: me.lastName,
      acronym: me.acronym,
      role: me.role,
      mustChoosePassword: me.mustChoosePassword,
    };
  }

  /**
   * Connexion par identifiant et mot de passe ; dépose le cookie de session.
   * Référence : legacy/app/Http/Controllers/AuthController.php.
   */
  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: Login,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthenticatedUser> {
    const user = await this.auth.login(body);
    setSessionCookie(
      response,
      createSessionValue(
        user.id,
        await this.auth.getSessionVersion(user.id),
        this.auth.sessionSecret,
      ),
      this.auth.secureCookies,
    );
    return user;
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response): void {
    clearSessionCookie(response, this.auth.secureCookies);
  }

  /**
   * Remplace le mot de passe provisoire par un mot de passe personnel. Demandé à la première
   * connexion, sauf pour les comptes de service.
   */
  @Post('personal-password')
  @HttpCode(204)
  async personalPassword(
    @Body(new ZodValidationPipe(personalPasswordSchema)) body: PersonalPassword,
    @Me() me: CurrentUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const sessionVersion = await this.auth.setPersonalPassword(me.id, body);
    setSessionCookie(
      response,
      createSessionValue(me.id, sessionVersion, this.auth.sessionSecret),
      this.auth.secureCookies,
    );
  }

  @Post('change-password')
  @HttpCode(204)
  async changePassword(
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePassword,
    @Me() me: CurrentUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const sessionVersion = await this.auth.changePassword(me.id, body);
    setSessionCookie(
      response,
      createSessionValue(me.id, sessionVersion, this.auth.sessionSecret),
      this.auth.secureCookies,
    );
  }
}
