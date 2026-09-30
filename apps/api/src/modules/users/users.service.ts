import { Injectable, Logger } from '@nestjs/common';
import type { CreateUser, UpdateUser, User } from '@unilim-edt/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { hashPassword } from '../auth/password';
import { MailService } from '../mail/mail.service';
import { generateTemporaryPassword, temporaryPasswordMail } from './temporary-password';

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
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  list(): Promise<User[]> {
    return this.prisma.user.findMany({ select: PUBLIC_FIELDS, orderBy: { lastName: 'asc' } });
  }

  get(id: number): Promise<User> {
    return this.prisma.user.findUniqueOrThrow({ where: { id }, select: PUBLIC_FIELDS });
  }

  /**
   * Crée un compte avec un mot de passe provisoire, envoyé par mail. Le mot de passe en clair
   * n'existe qu'ici, le temps d'écrire le mail : seule son empreinte est enregistrée.
   */
  async create(data: CreateUser): Promise<User> {
    const password = generateTemporaryPassword();
    const user = await this.prisma.user.create({
      data: { ...data, temporaryPasswordHash: await hashPassword(password) },
      select: PUBLIC_FIELDS,
    });
    await this.sendTemporaryPassword(user, password, 'création');
    return user;
  }

  update(id: number, data: UpdateUser): Promise<User> {
    return this.prisma.user.update({ where: { id }, data, select: PUBLIC_FIELDS });
  }

  async remove(id: number): Promise<void> {
    await this.prisma.user.delete({ where: { id } });
  }

  /**
   * Remet un mot de passe provisoire et l'envoie. Le mot de passe personnel est effacé : sans
   * ça l'ancien continuerait de fonctionner et la réinitialisation ne servirait à rien.
   * Ne fonctionne pas si l'utilisateur est un admin
   */
  async resetPassword(id: number): Promise<User> {
    const userAdmin = await this.prisma.user.findFirst({
      where : { 
        id:id, 
        role:"ADMIN"
      }, 
      select: PUBLIC_FIELDS  
    });
    if (userAdmin) {
      return userAdmin;
    }

    const password = generateTemporaryPassword();
    const user = await this.prisma.user.update({
      where: { id },
      data: { temporaryPasswordHash: await hashPassword(password), passwordHash: null },
      select: PUBLIC_FIELDS,
    });
    await this.sendTemporaryPassword(user, password, 'réinitialisation');
    return user;
  }

  /**
   * Un envoi qui échoue ne doit pas annuler l'opération : le compte existe, son mot de passe
   * est posé, et laisser remonter l'erreur ici donnerait un 500 après une écriture réussie.
   * L'échec est tracé pour que l'administrateur puisse relancer une réinitialisation.
   */
  private async sendTemporaryPassword(
    user: User,
    password: string,
    reason: 'création' | 'réinitialisation',
  ): Promise<void> {
    const { subject, text } = temporaryPasswordMail(
      user.firstName,
      user.username,
      password,
      reason,
    );
    try {
      await this.mail.send({ to: user.email, subject, text });
    } catch (error) {
      this.logger.error(
        `Mot de passe provisoire de ${user.username} non envoyé à ${user.email} : relancer une réinitialisation.`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
