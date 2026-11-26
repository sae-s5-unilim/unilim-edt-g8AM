import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { ListTimetableEntriesQuery } from '@unilim-edt/shared';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { EntryAudience } from './placement-rules';

/** Public d'un cours, validé : un groupe, un sous-groupe ou la promotion entière. */
export interface ResolvedAudience {
  groupId: number | null;
  subgroupId: number | null;
  audience: EntryAudience;
}

/** Publics de l'emploi du temps : ce que chacun voit, et à qui un cours peut s'adresser. */
@Injectable()
export class TimetableAudienceService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Cours qu'un public voit : un groupe voit ses propres cours et ceux de sa promotion ; un
   * sous-groupe voit les siens, ceux de son groupe et ceux de sa promotion.
   */
  async audienceFilter(query: ListTimetableEntriesQuery): Promise<Prisma.TimetableEntryWhereInput> {
    if (query.promotionId !== undefined) {
      return { promotionId: query.promotionId };
    }

    if (query.groupId !== undefined) {
      const group = await this.prisma.group.findUniqueOrThrow({
        where: { id: query.groupId },
        select: { id: true, promotionId: true },
      });
      // Les TP de ses sous-groupes aussi : un étudiant du groupe est dans l'un d'eux
      return {
        OR: [
          { groupId: group.id },
          { subgroup: { groupId: group.id } },
          { promotionId: group.promotionId, groupId: null, subgroupId: null },
        ],
      };
    }

    const subgroup = await this.prisma.subgroup.findUniqueOrThrow({
      where: { id: query.subgroupId },
      select: { id: true, group: { select: { id: true, promotionId: true } } },
    });
    return {
      OR: [
        { subgroupId: subgroup.id },
        { groupId: subgroup.group.id, subgroupId: null },
        { promotionId: subgroup.group.promotionId, groupId: null, subgroupId: null },
      ],
    };
  }

  /**
   * Nouveau public d'un cours : un groupe, un sous-groupe ou la promotion entière, à condition
   * qu'il appartienne à la promotion du cours.
   */
  async resolveAudience(
    promotionId: number,
    groupId: number | null,
    subgroupId: number | null,
  ): Promise<ResolvedAudience> {
    if (subgroupId !== null) {
      const subgroup = await this.prisma.subgroup.findUnique({
        where: { id: subgroupId },
        select: { groupId: true, group: { select: { promotionId: true } } },
      });
      if (!subgroup) {
        throw new NotFoundException('Sous-groupe introuvable');
      }
      if (subgroup.group.promotionId !== promotionId) {
        throw new BadRequestException('Ce sous-groupe n’appartient pas à la promotion du cours.');
      }
      return {
        groupId: null,
        subgroupId,
        audience: { promotionId, groupId: subgroup.groupId, subgroupId, level: 'subgroup' },
      };
    }
    if (groupId !== null) {
      const group = await this.prisma.group.findUnique({
        where: { id: groupId },
        select: { promotionId: true },
      });
      if (!group) {
        throw new NotFoundException('Groupe introuvable');
      }
      if (group.promotionId !== promotionId) {
        throw new BadRequestException('Ce groupe n’appartient pas à la promotion du cours.');
      }
      return {
        groupId,
        subgroupId: null,
        audience: { promotionId, groupId, subgroupId: null, level: 'group' },
      };
    }
    return {
      groupId: null,
      subgroupId: null,
      audience: { promotionId, groupId: null, subgroupId: null, level: 'promotion' },
    };
  }
}
