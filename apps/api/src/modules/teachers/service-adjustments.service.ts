import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateServiceAdjustment,
  DeleteServiceAdjustment,
  ServiceAdjustment,
} from '@unilim-edt/shared';
import type { CurrentUser } from '../../common/auth/current-user';
import { SERVICE_ADJUSTMENT_SELECT, toServiceAdjustment } from '../../common/mappers';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Ajustements des heures dues d'un enseignant pour son année : heures en plus ou en moins, chacune
 * avec sa raison. Une suppression garde la ligne (date, auteur, commentaire de suppression) : rien
 * ne disparaît de l'historique.
 */
@Injectable()
export class ServiceAdjustmentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Un lecteur ne voit que ses propres ajustements ; responsable et administrateur voient tout. */
  async list(
    teacherId: number,
    me: Pick<CurrentUser, 'id' | 'role'>,
  ): Promise<ServiceAdjustment[]> {
    const teacher = await this.prisma.teacher.findUnique({
      where: { id: teacherId },
      select: { userId: true },
    });
    if (!teacher) throw new NotFoundException('Enseignant introuvable.');
    if (me.role === 'VIEWER' && teacher.userId !== me.id) {
      throw new ForbiddenException('Vous ne pouvez consulter que vos propres ajustements.');
    }
    const rows = await this.prisma.serviceAdjustment.findMany({
      where: { teacherId },
      select: SERVICE_ADJUSTMENT_SELECT,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toServiceAdjustment);
  }

  async create(
    teacherId: number,
    input: CreateServiceAdjustment,
    me: Pick<CurrentUser, 'id'>,
  ): Promise<ServiceAdjustment> {
    const teacher = await this.prisma.teacher.findUnique({
      where: { id: teacherId },
      select: { id: true },
    });
    if (!teacher) throw new NotFoundException('Enseignant introuvable.');
    return toServiceAdjustment(
      await this.prisma.serviceAdjustment.create({
        data: { teacherId, hours: input.hours, comment: input.comment, authorId: me.id },
        select: SERVICE_ADJUSTMENT_SELECT,
      }),
    );
  }

  async remove(
    id: number,
    input: DeleteServiceAdjustment,
    me: Pick<CurrentUser, 'id'>,
  ): Promise<ServiceAdjustment> {
    const adjustment = await this.prisma.serviceAdjustment.findUnique({
      where: { id },
      select: { deletedAt: true },
    });
    if (!adjustment) throw new NotFoundException('Ajustement introuvable.');
    if (adjustment.deletedAt !== null) {
      throw new ConflictException('Cet ajustement est déjà supprimé.');
    }
    return toServiceAdjustment(
      await this.prisma.serviceAdjustment.update({
        where: { id },
        data: { deletedAt: new Date(), deletedById: me.id, deletionComment: input.comment },
        select: SERVICE_ADJUSTMENT_SELECT,
      }),
    );
  }
}
