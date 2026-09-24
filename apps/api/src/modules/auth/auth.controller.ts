import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import type { User } from '@unilim-edt/shared';
import { type CurrentUser, Me } from '../../common/auth/current-user';
import { Public } from '../../common/auth/public.decorator';
import { toImplement } from '../../common/http/not-implemented';

@Controller('auth')
export class AuthController {
  /** Utilisateur connecté. Avec l'authentification bouchonnée, c'est celui de `DEV_USER`. */
  @Get('me')
  me(@Me() me: CurrentUser): User {
    return {
      id: me.id,
      username: me.username,
      email: me.email,
      firstName: me.firstName,
      lastName: me.lastName,
      acronym: me.acronym,
      role: me.role,
    };
  }

  /**
   * Connexion par identifiant et mot de passe ; crée la session. Publique par nature.
   * Référence : legacy/app/Http/Controllers/AuthController.php.
   */
  @Public()
  @Post('login')
  @HttpCode(204)
  login(): never {
    return toImplement('Auth et utilisateurs');
  }

  @Post('logout')
  @HttpCode(204)
  logout(): never {
    return toImplement('Auth et utilisateurs');
  }

  /** Remplace le mot de passe provisoire par un mot de passe personnel. */
  @Post('personal-password')
  @HttpCode(204)
  personalPassword(): never {
    return toImplement('Auth et utilisateurs');
  }
}
