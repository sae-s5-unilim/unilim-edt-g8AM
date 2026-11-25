import { ConflictException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import type { CreateUser, UpdateUser, User } from '@unilim-edt/shared';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { hashPassword } from '../auth/password';
import { MailService } from '../mail/mail.service';
import { generateTemporaryPassword, temporaryPasswordMail } from './temporary-password';

/**
 * Champs lus en base. `passwordHash` n'est lu que pour calculer `hasPassword` : il est retiré
 * par `toUser` et ne sort jamais de ce service.
 */
const PUBLIC_FIELDS = {
  id: true,
  username: true,
  email: true,
  firstName: true,
  lastName: true,
  acronym: true,
  role: true,
  wantsSameRoom: true,
  passwordHash: true,
  _count: { select: { teachers: true } },
} as const;

type UserRow = Prisma.UserGetPayload<{ select: typeof PUBLIC_FIELDS }>;

const toUser = ({ passwordHash, _count, ...user }: UserRow): User => ({
  ...user,
  hasPassword: passwordHash !== null,
  isTeacher: _count.teachers > 0,
});

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  async list(): Promise<User[]> {
    const users = await this.prisma.user.findMany({
      select: PUBLIC_FIELDS,
      orderBy: { lastName: 'asc' },
    });
    return users.map(toUser);
  }

  async get(id: number): Promise<User> {
    return toUser(
      await this.prisma.user.findUniqueOrThrow({ where: { id }, select: PUBLIC_FIELDS }),
    );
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
    return toUser(user);
  }

  async update(id: number, data: UpdateUser): Promise<User> {
    return toUser(await this.prisma.user.update({ where: { id }, data, select: PUBLIC_FIELDS }));
  }

  async remove(id: number): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: { role: true },
    });
    if (user.role === 'ADMIN') {
      throw new ForbiddenException('La suppression d’un compte administrateur est interdite.');
    }
    await this.assertNotTeachingAnywhere(id);
    await this.prisma.user.delete({ where: { id } });
  }

  /**
   * Supprimer un utilisateur supprime sa fiche enseignant, que la base refuse tant qu'elle est liée
   * à des cours : sans ce contrôle, l'API répondrait un refus générique. On dit ici ce qui bloque.
   */
  private async assertNotTeachingAnywhere(userId: number): Promise<void> {
    const [slots, entries] = await Promise.all([
      this.prisma.slotTeacher.count({ where: { teacher: { userId } } }),
      this.prisma.timetableEntryTeacher.count({ where: { teacher: { userId } } }),
    ]);
    if (slots === 0 && entries === 0) return;

    const parts = [
      slots > 0 ? `${slots} créneau${slots > 1 ? 'x' : ''} du prévisionnel` : null,
      entries > 0 ? `${entries} cours placé${entries > 1 ? 's' : ''}` : null,
    ].filter((part) => part !== null);
    throw new ConflictException(
      `Cet utilisateur enseigne dans ${parts.join(' et ')} : retirez-le de ces cours avant de le supprimer.`,
    );
  }

  /**
   * Remet un mot de passe provisoire et l'envoie. Le mot de passe personnel est effacé : sans
   * ça l'ancien continuerait de fonctionner et la réinitialisation ne servirait à rien.
   * Refusée pour un administrateur (403).
   */
  async resetPassword(id: number): Promise<User> {
    const targetUser = await this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: { role: true },
    });
    if (targetUser.role === 'ADMIN') {
      throw new ForbiddenException(
        "Le mot de passe d'un administrateur ne peut pas être réinitialisé.",
      );
    }

    const password = generateTemporaryPassword();
    const user = await this.prisma.user.update({
      where: { id },
      data: { temporaryPasswordHash: await hashPassword(password), passwordHash: null },
      select: PUBLIC_FIELDS,
    });
    await this.sendTemporaryPassword(user, password, 'réinitialisation');
    return toUser(user);
  }

  /**
   * Un envoi qui échoue ne doit pas annuler l'opération : le compte existe, son mot de passe
   * est posé, et laisser remonter l'erreur ici donnerait un 500 après une écriture réussie.
   * L'échec est tracé pour que l'administrateur puisse relancer une réinitialisation.
   */
  private async sendTemporaryPassword(
    user: UserRow,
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
