import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  createUserSchema,
  ROLE_LABELS,
  updateUserSchema,
  type CreateUser,
  type Role,
  type UpdateUser,
  type User,
} from '@unilim-edt/shared';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { toImplement } from '../../common/http/not-implemented';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { UsersService } from './users.service';

@Controller()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /** Rôles possibles, avec leur libellé affiché. */
  @Get('roles')
  roles(): { value: Role; label: string }[] {
    return (Object.keys(ROLE_LABELS) as Role[]).map((value) => ({
      value,
      label: ROLE_LABELS[value],
    }));
  }

  @Get('users')
  @Roles('ADMIN')
  list(): Promise<User[]> {
    return this.users.list();
  }

  @Get('users/:id')
  @Roles('ADMIN')
  get(@Param('id', IdPipe) id: number): Promise<User> {
    return this.users.get(id);
  }

  @Post('users')
  @Roles('ADMIN')
  create(@Body(new ZodValidationPipe(createUserSchema)) body: CreateUser): Promise<User> {
    return this.users.create(body);
  }

  @Patch('users/:id')
  @Roles('ADMIN')
  update(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updateUserSchema)) body: UpdateUser,
  ): Promise<User> {
    return this.users.update(id, body);
  }

  @Delete('users/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.users.remove(id);
  }

  /** Génère un mot de passe provisoire et l'envoie par mail. */
  @Post('users/:id/reset-password')
  @Roles('ADMIN')
  resetPassword(@Param('id', IdPipe) _id: number): never {
    return toImplement('Auth et utilisateurs');
  }
}
