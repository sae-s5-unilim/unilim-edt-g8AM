import { ConflictException, Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { applyRecurringRulesToWeek } from '../years/years.service';
import {
  audienceOf,
  buildAudienceLookup,
  buildTeacherLookup,
  buildTeachingLookup,
  buildWeekLookup,
  courseOf,
  findTeacher,
  findTeaching,
  missingTeachings,
  readCsvRows,
  temporaryApogeeCodes,
  type AudienceLookup,
  type CsvRow,
  type CsvSlot,
} from './provisional-csv';

/** Ce que l'import répond au front. */
export interface ProvisionalImportResult {
  success: true;
  importedCount: number;
  weeksImpacted: number;
  createdTeachings: Array<{ id: number; title: string; apogeeCode: string }>;
}

/** Correspondances de l'année, complétées au fil de l'import (matières et semaines créées). */
interface YearLookups {
  audiences: AudienceLookup;
  weeks: Map<number | string, number>;
  teachings: Map<string, number>;
  teachers: Map<string, number>;
}

/**
 * Import du prévisionnel d'une année depuis un export CSV. Les matières et semaines inconnues sont
 * créées ; les créneaux des semaines du fichier sont remplacés en entier.
 */
@Injectable()
export class ProvisionalCsvImportService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Importe les créneaux prévisionnels depuis un fichier CSV pour une année universitaire donnée.
   * Remplace intégralement les créneaux existants sur les semaines concernées du fichier.
   */
  async importProvisionalFromCsv(
    yearId: number,
    csvContent: string,
  ): Promise<ProvisionalImportResult> {
    const rows = readCsvRows(csvContent);
    await this.assertNoCompletedWeek(yearId, rows);
    const { lookups, apogeeCodes } = await this.loadYear(yearId);

    const createdTeachings = await this.createMissingTeachings(yearId, rows, lookups, apogeeCodes);

    const slots: CsvSlot[] = [];
    const weekIds = new Set<number>();
    for (const row of rows) {
      if (!row.year || !row.week || !row.group) continue;
      const weekId = await this.weekOf(yearId, Number.parseInt(row.week, 10), lookups.weeks);
      weekIds.add(weekId);
      const slot = slotOf(row, weekId, lookups);
      if (slot) {
        slots.push(slot);
      }
    }

    const importedCount = await this.replaceSlots(yearId, [...weekIds], slots);
    return {
      success: true,
      importedCount,
      weeksImpacted: weekIds.size,
      createdTeachings,
    };
  }

  /**
   * L'import remplace tous les créneaux des semaines du fichier, et leurs cours placés suivent
   * (suppression en cascade) : il est refusé, avant toute écriture, si l'une d'elles est réalisée.
   */
  private async assertNoCompletedWeek(yearId: number, rows: CsvRow[]): Promise<void> {
    const numbers = new Set<number>();
    for (const row of rows) {
      if (!row.year || !row.week || !row.group) continue;
      const number = Number.parseInt(row.week, 10);
      if (Number.isInteger(number)) numbers.add(number);
    }
    const completed = await this.prisma.week.findMany({
      where: { yearId, number: { in: [...numbers] }, isCompleted: true },
      select: { name: true },
      orderBy: { number: 'asc' },
    });
    if (completed.length === 0) return;

    const names = completed.map((week) => week.name).join(', ');
    throw new ConflictException(
      completed.length === 1
        ? `Import refusé : la semaine ${names} est marquée réalisée. Rouvrez-la ou retirez-la du fichier.`
        : `Import refusé : les semaines ${names} sont marquées réalisées. Rouvrez-les ou retirez-les du fichier.`,
    );
  }

  /** Préchargement en mémoire des entités de l'année, pour éviter une requête par ligne. */
  private async loadYear(
    yearId: number,
  ): Promise<{ lookups: YearLookups; apogeeCodes: (code: string) => string }> {
    const [weeks, teachings, promotions, teachers, users] = await Promise.all([
      this.prisma.week.findMany({
        where: { yearId },
        select: { id: true, number: true, name: true },
      }),
      this.prisma.teaching.findMany({
        where: { yearId },
        select: { id: true, title: true, apogeeCode: true },
      }),
      this.prisma.promotion.findMany({
        where: { yearId },
        include: { groups: { include: { subgroups: true } } },
      }),
      this.prisma.teacher.findMany({
        where: { yearId },
        select: { id: true, userId: true },
      }),
      this.prisma.user.findMany({
        select: { id: true, firstName: true, lastName: true },
      }),
    ]);
    return {
      lookups: {
        audiences: buildAudienceLookup(promotions),
        weeks: buildWeekLookup(weeks),
        teachings: buildTeachingLookup(teachings),
        teachers: buildTeacherLookup(teachers, users),
      },
      apogeeCodes: temporaryApogeeCodes(teachings.map((teaching) => teaching.apogeeCode)),
    };
  }

  /**
   * Crée les matières du fichier inconnues de l'année, avec le total de leurs heures et un code
   * Apogée provisoire qui force leur modification côté front.
   */
  private async createMissingTeachings(
    yearId: number,
    rows: CsvRow[],
    lookups: YearLookups,
    apogeeCode: (code: string) => string,
  ): Promise<ProvisionalImportResult['createdTeachings']> {
    const created: ProvisionalImportResult['createdTeachings'] = [];
    for (const [code, missing] of missingTeachings(rows, lookups.teachings)) {
      const teaching = await this.prisma.teaching.create({
        data: {
          title: missing.rawName,
          apogeeCode: apogeeCode(code),
          yearId,
          cmHoursInitial: missing.cm,
          tdHoursInitial: missing.td,
          tpHoursInitial: missing.tp,
          cmRequiresComputers: false,
          tdRequiresComputers: false,
          tpRequiresComputers: true,
        },
      });
      // Les lignes suivantes trouvent la nouvelle matière
      lookups.teachings.set(code, teaching.id);
      lookups.teachings.set(missing.rawName.trim().toUpperCase(), teaching.id);
      created.push({ id: teaching.id, title: teaching.title, apogeeCode: teaching.apogeeCode });
    }
    return created;
  }

  /** Semaine de ce numéro, créée (avec les disponibilités récurrentes) si l'année ne l'a pas. */
  private async weekOf(
    yearId: number,
    number: number,
    weeks: Map<number | string, number>,
  ): Promise<number> {
    const existing = weeks.get(number);
    if (existing) {
      return existing;
    }
    const week = await this.prisma.week.create({
      data: { number, name: `S${number}`, yearId },
    });
    await applyRecurringRulesToWeek(this.prisma, week.id, yearId);
    weeks.set(number, week.id);
    weeks.set(`S${number}`, week.id);
    return week.id;
  }

  /**
   * Remplace les créneaux de l'année sur les semaines du fichier, en une transaction : purge
   * ciblée puis insertion. Rend le nombre de créneaux créés.
   */
  private replaceSlots(yearId: number, weekIds: number[], slots: CsvSlot[]): Promise<number> {
    return this.prisma.$transaction(
      async (tx) => {
        const scope = { weekId: { in: weekIds }, teaching: { yearId } };
        await tx.slotTeacher.deleteMany({ where: { slot: scope } });
        await tx.slot.deleteMany({ where: scope });
        for (const slot of slots) {
          await createSlot(tx, slot);
        }
        return slots.length;
      },
      { timeout: 30000, maxWait: 5000 },
    );
  }
}

/** Créneau d'une ligne, ou rien si sa matière est inconnue ou sa durée nulle. */
function slotOf(row: CsvRow, weekId: number, lookups: YearLookups): CsvSlot | null {
  if (!row.subject) return null;
  const { teachingId } = findTeaching(lookups.teachings, row.subject);
  if (!teachingId) return null;

  const { courseType, durationMinutes } = courseOf(row);
  if (durationMinutes <= 0) return null;

  const year = Number.parseInt(row.year ?? '', 10);
  const group = Number.parseInt(row.group ?? '', 10);
  return {
    weekId,
    teachingId,
    courseType,
    durationMinutes,
    ...audienceOf(lookups.audiences, year, group, courseType),
    teacherId: findTeacher(lookups.teachers, row),
  };
}

async function createSlot(tx: Prisma.TransactionClient, data: CsvSlot): Promise<void> {
  try {
    const slot = await tx.slot.create({
      data: {
        weekId: data.weekId,
        teachingId: data.teachingId,
        courseType: data.courseType,
        durationMinutes: data.durationMinutes,
        promotionId: data.promotionId ?? null,
        groupId: data.groupId ?? null,
        subgroupId: data.subgroupId ?? null,
        isNeutralized: false,
        isEvaluation: false,
        isReplaced: false,
      },
    });
    if (data.teacherId) {
      await tx.slotTeacher.create({ data: { slotId: slot.id, teacherId: data.teacherId } });
    }
  } catch (err) {
    console.error('--- ERREUR PRISMA SUR LE PREMIER SLOT ---');
    console.error(err);
    console.error('--- DONNEES ENVOYEES ---');
    console.error(data);
    throw err; // Obligatoire pour stopper la transaction
  }
}
