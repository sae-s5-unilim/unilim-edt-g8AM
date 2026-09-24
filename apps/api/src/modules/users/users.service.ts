import { Injectable } from '@nestjs/common';
import type { CreateUser, UpdateUser, User } from '@unilim-edt/shared';
import { PrismaService } from '../../prisma/prisma.service';

/** Les mots de passe ne sortent jamais de la base par cette API. */
const PUBLIC_FIELDS = {
  id: true,
  username: true,
  email: true,
  firstName: true,
  lastName: true,
  acronym: true,
  role: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  list(): Promise<User[]> {
    return this.prisma.user.findMany({ select: PUBLIC_FIELDS, orderBy: { lastName: 'asc' } });
  }

  get(id: number): Promise<User> {
    return this.prisma.user.findUniqueOrThrow({ where: { id }, select: PUBLIC_FIELDS });
  }

  /** Le mot de passe provisoire et son envoi par mail relèvent de l'axe « Auth ». */
  create(data: CreateUser): Promise<User> {
    return this.prisma.user.create({ data, select: PUBLIC_FIELDS });
  }

  update(id: number, data: UpdateUser): Promise<User> {
    return this.prisma.user.update({ where: { id }, data, select: PUBLIC_FIELDS });
  }

  async remove(id: number): Promise<void> {
    await this.prisma.user.delete({ where: { id } });
  }
}
