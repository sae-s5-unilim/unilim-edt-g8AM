import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { TeacherCategory, TeacherCategoryInput } from '@unilim-edt/shared';
import { PrismaService } from '../../prisma/prisma.service';

type CategoryRow = {
  id: number;
  name: string;
  dueHours: { toString(): string } | null;
  weeklyMaxHours: number;
  dailyMaxHours: number;
  maxConsecutiveCourses: number;
  groupDays: boolean;
  _count: { teachers: number };
};

const toCategory = (row: CategoryRow): TeacherCategory => ({
  id: row.id,
  name: row.name,
  dueHours: row.dueHours === null ? null : Number(row.dueHours),
  weeklyMaxHours: row.weeklyMaxHours,
  dailyMaxHours: row.dailyMaxHours,
  maxConsecutiveCourses: row.maxConsecutiveCourses,
  groupDays: row.groupDays,
  teacherCount: row._count.teachers,
});

const WITH_COUNT = { _count: { select: { teachers: true } } } as const;

/**
 * Catégories de personnel, communes à toutes les années : heures dues et plafonds du solveur. Un
 * nom n'apparaît qu'une fois, et une catégorie attribuée à un enseignant ne se supprime pas.
 */
@Injectable()
export class TeacherCategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<TeacherCategory[]> {
    const rows = await this.prisma.teacherCategory.findMany({
      include: WITH_COUNT,
      orderBy: { name: 'asc' },
    });
    return rows.map(toCategory);
  }

  async create(input: TeacherCategoryInput): Promise<TeacherCategory> {
    await this.assertNameFree(input.name);
    return toCategory(
      await this.prisma.teacherCategory.create({ data: input, include: WITH_COUNT }),
    );
  }

  async update(id: number, input: TeacherCategoryInput): Promise<TeacherCategory> {
    await this.findOrFail(id);
    await this.assertNameFree(input.name, id);
    return toCategory(
      await this.prisma.teacherCategory.update({ where: { id }, data: input, include: WITH_COUNT }),
    );
  }

  async remove(id: number): Promise<void> {
    const category = await this.findOrFail(id);
    if (category._count.teachers > 0) {
      throw new ConflictException(
        `La catégorie « ${category.name} » est attribuée à ${category._count.teachers} enseignant(s) : changez d'abord leur catégorie.`,
      );
    }
    await this.prisma.teacherCategory.delete({ where: { id } });
  }

  private async findOrFail(id: number) {
    const category = await this.prisma.teacherCategory.findUnique({
      where: { id },
      include: WITH_COUNT,
    });
    if (!category) throw new NotFoundException('Catégorie de personnel introuvable.');
    return category;
  }

  private async assertNameFree(name: string, exceptId?: number): Promise<void> {
    const same = await this.prisma.teacherCategory.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId ? { NOT: { id: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (same) throw new ConflictException(`Une catégorie s'appelle déjà « ${name} ».`);
  }
}
