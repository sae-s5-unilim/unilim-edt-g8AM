import { ConflictException, Injectable } from '@nestjs/common';
import type {
  CreateGroup,
  CreatePromotion,
  createSubgroupSchema,
  Group,
  Promotion,
  Subgroup,
  UpdateGroup,
  UpdatePromotion,
  UpdateSubgroup,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { PrismaService } from '../../prisma/prisma.service';

const includeSubgroups = (includeArchived = false) => ({
  subgroups: {
    ...(includeArchived ? {} : { where: { archived: false } }),
    orderBy: { name: 'asc' as const },
  },
});

const includeTree = (includeArchived = false) => ({
  periods: true,
  groups: {
    ...(includeArchived ? {} : { where: { archived: false } }),
    orderBy: { name: 'asc' as const },
    include: includeSubgroups(includeArchived),
  },
});

type SubgroupRow = {
  id: number;
  groupId: number;
  name: string;
  studentsCount: number;
  archived: boolean;
};
type GroupRow = {
  id: number;
  promotionId: number;
  name: string;
  archived: boolean;
  subgroups: SubgroupRow[];
};
type PromotionRow = {
  id: number;
  yearId: number;
  name: string;
  periods: { periodId: number }[];
  groups: GroupRow[];
};

const toSubgroup = ({ id, groupId, name, studentsCount, archived }: SubgroupRow): Subgroup => ({
  id,
  groupId,
  name,
  studentsCount,
  archived,
});

const toGroup = (g: GroupRow): Group => ({
  id: g.id,
  promotionId: g.promotionId,
  name: g.name,
  archived: g.archived,
  subgroups: g.subgroups.map(toSubgroup),
});

const toPromotion = (p: PromotionRow): Promotion => ({
  id: p.id,
  yearId: p.yearId,
  name: p.name,
  periodIds: p.periods.map((x) => x.periodId).sort((a, b) => a - b),
  groups: p.groups.map(toGroup),
});

/**
 * Promotions, groupes de TD et groupes de TP. La base refuse de supprimer un élément encore
 * utilisé par le calendrier prévisionnel ou un emploi du temps (#46) : l'API répond alors 409.
 */
@Injectable()
export class GroupsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPromotions(yearId: number, includeArchived = false): Promise<Promotion[]> {
    await this.prisma.year.findUniqueOrThrow({ where: { id: yearId }, select: { id: true } });
    const rows = await this.prisma.promotion.findMany({
      where: { yearId },
      include: includeTree(includeArchived),
      orderBy: { name: 'asc' },
    });
    return rows.map(toPromotion);
  }

  async getPromotion(id: number, includeArchived = false): Promise<Promotion> {
    return toPromotion(
      await this.prisma.promotion.findUniqueOrThrow({
        where: { id },
        include: includeTree(includeArchived),
      }),
    );
  }

  async createPromotion(yearId: number, input: CreatePromotion): Promise<Promotion> {
    const row = await this.prisma.promotion.create({
      data: {
        yearId,
        name: input.name,
        periods: { create: input.periodIds.map((periodId) => ({ periodId })) },
      },
      include: includeTree(false),
    });
    return toPromotion(row);
  }

  async updatePromotion(id: number, input: UpdatePromotion): Promise<Promotion> {
    const row = await this.prisma.promotion.update({
      where: { id },
      data: {
        name: input.name,
        periods: input.periodIds
          ? { deleteMany: {}, create: input.periodIds.map((periodId) => ({ periodId })) }
          : undefined,
      },
      include: includeTree(false),
    });
    return toPromotion(row);
  }

  async removePromotion(id: number): Promise<void> {
    await this.prisma.promotion.delete({ where: { id } });
  }

  async getGroup(id: number, includeArchived = false): Promise<Group> {
    return toGroup(
      await this.prisma.group.findUniqueOrThrow({
        where: { id },
        include: includeSubgroups(includeArchived),
      }),
    );
  }

  async getSubgroup(id: number): Promise<Subgroup> {
    return toSubgroup(await this.prisma.subgroup.findUniqueOrThrow({ where: { id } }));
  }

  async createGroup(promotionId: number, input: CreateGroup): Promise<Group> {
    return toGroup(
      await this.prisma.group.create({
        data: { promotionId, ...input },
        include: includeSubgroups(false),
      }),
    );
  }

  async updateGroup(id: number, input: UpdateGroup): Promise<Group> {
    if (input.archived === true) {
      const [slotCount, entryCount] = await Promise.all([
        this.prisma.slot.count({
          where: { OR: [{ groupId: id }, { subgroup: { groupId: id } }] },
        }),
        this.prisma.timetableEntry.count({
          where: { OR: [{ groupId: id }, { subgroup: { groupId: id } }] },
        }),
      ]);
      if (slotCount > 0 || entryCount > 0) {
        throw new ConflictException(
          "Impossible d'archiver ce groupe : il est utilisé dans le calendrier prévisionnel ou l'emploi du temps.",
        );
      }
    }
    return toGroup(
      await this.prisma.group.update({
        where: { id },
        data: input,
        include: includeSubgroups(true),
      }),
    );
  }

  async removeGroup(id: number): Promise<void> {
    await this.prisma.group.delete({ where: { id } });
  }

  async createSubgroup(
    groupId: number,
    input: z.output<typeof createSubgroupSchema>,
  ): Promise<Subgroup> {
    return toSubgroup(await this.prisma.subgroup.create({ data: { groupId, ...input } }));
  }

  async updateSubgroup(id: number, input: UpdateSubgroup): Promise<Subgroup> {
    if (input.archived === true) {
      const [slotCount, entryCount] = await Promise.all([
        this.prisma.slot.count({ where: { subgroupId: id } }),
        this.prisma.timetableEntry.count({ where: { subgroupId: id } }),
      ]);
      if (slotCount > 0 || entryCount > 0) {
        throw new ConflictException(
          "Impossible d'archiver ce sous-groupe : il est utilisé dans le calendrier prévisionnel ou l'emploi du temps.",
        );
      }
    }
    return toSubgroup(await this.prisma.subgroup.update({ where: { id }, data: input }));
  }

  async removeSubgroup(id: number): Promise<void> {
    await this.prisma.subgroup.delete({ where: { id } });
  }
}
