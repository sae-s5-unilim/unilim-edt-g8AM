import { ConflictException, Injectable } from '@nestjs/common';
import type { CsvImportResult, SkippedSlot } from '@unilim-edt/shared';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { applyRecurringRulesToWeek } from '../years/years.service';
import { resolveCsvAudience, type CsvPromotion } from './csv-audience';
import {
  buildTeacherLookup,
  buildTeachingLookup,
  buildWeekLookup,
  courseOf,
  findTeacher,
  findTeaching,
  missingTeachings,
  readCsvRows,
  temporaryApogeeCodes,
  type CsvRow,
  type CsvSlot,
} from './provisional-csv';
import { overloadMessage, selectSlotsWithinCapacity } from './weekly-capacity';
import { CAPACITY_SELECT, loadCapacityContext } from './weekly-capacity-context';

/** Correspondances de l'année, complétées au fil de l'import (matières et semaines créées). */
interface YearLookups {
  promotions: CsvPromotion[];
  weeks: Map<number | string, number>;
  teachings: Map<string, number>;
  teachers: Map<string, number>;
  /** Code et intitulé d'un enseignement, pour la liste des créneaux non importés. */
  teachingInfo: Map<number, { code: string; title: string }>;
  /** « Prénom Nom » d'un enseignant, pour la même liste. */
  teacherNames: Map<number, string>;
}

/** Une ligne dont la promotion, le groupe ou le sous-groupe est introuvable : jamais écrite. */
interface UnresolvedSlot {
  weekId: number;
  teachingId: number;
  courseType: CsvSlot['courseType'];
  durationMinutes: number;
  teacherId?: number;
  audience: string;
  reason: string;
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
  async importProvisionalFromCsv(yearId: number, csvContent: string): Promise<CsvImportResult> {
    const rows = readCsvRows(csvContent);
    await this.assertNoCompletedWeek(yearId, rows);
    const { lookups, apogeeCodes } = await this.loadYear(yearId);

    const createdTeachings = await this.createMissingTeachings(yearId, rows, lookups, apogeeCodes);

    const slots: CsvSlot[] = [];
    const unresolved: UnresolvedSlot[] = [];
    const weekIds = new Set<number>();
    for (const row of rows) {
      if (!row.year || !row.week || !row.group) continue;
      const weekId = await this.weekOf(yearId, Number.parseInt(row.week, 10), lookups.weeks);
      weekIds.add(weekId);
      const slot = slotOf(row, weekId, lookups);
      if (slot && 'reason' in slot) {
        unresolved.push(slot);
      } else if (slot) {
        slots.push(slot);
      }
    }

    const { importedCount, skippedSlots } = await this.replaceSlots(
      yearId,
      [...weekIds],
      slots,
      unresolved,
      lookups,
    );
    return {
      success: true,
      importedCount,
      weeksImpacted: weekIds.size,
      createdTeachings,
      skippedSlots,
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
    const userNames = new Map(
      users.map((user) => [
        user.id,
        `${user.firstName ?? ''} ${user.lastName ?? ''}`.replace(/\s+/g, ' ').trim(),
      ]),
    );
    const teacherNames = new Map<number, string>();
    for (const teacher of teachers) {
      const name = userNames.get(teacher.userId);
      if (name) teacherNames.set(teacher.id, name);
    }
    return {
      lookups: {
        promotions,
        weeks: buildWeekLookup(weeks),
        teachings: buildTeachingLookup(teachings),
        teachers: buildTeacherLookup(teachers, users),
        teachingInfo: new Map(
          teachings.map((teaching) => [
            teaching.id,
            { code: teaching.apogeeCode, title: teaching.title },
          ]),
        ),
        teacherNames,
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
  ): Promise<CsvImportResult['createdTeachings']> {
    const created: CsvImportResult['createdTeachings'] = [];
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
      lookups.teachingInfo.set(teaching.id, { code: teaching.apogeeCode, title: teaching.title });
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
   * Remplace les créneaux de l'année sur les semaines du fichier, en une transaction : choix des
   * créneaux qui tiennent dans la capacité horaire de chaque semaine, purge ciblée, insertion.
   * Rend le nombre de créneaux créés et ceux qui ont été écartés.
   */
  private replaceSlots(
    yearId: number,
    weekIds: number[],
    slots: CsvSlot[],
    unresolved: UnresolvedSlot[],
    lookups: YearLookups,
  ): Promise<{ importedCount: number; skippedSlots: SkippedSlot[] }> {
    const skipped = (
      slot: Omit<UnresolvedSlot, 'reason' | 'audience'>,
      weekName: string,
      audience: string,
      reason: string,
    ): SkippedSlot => {
      const teaching = lookups.teachingInfo.get(slot.teachingId);
      return {
        weekName,
        teachingCode: teaching?.code ?? '',
        teachingTitle: teaching?.title ?? '',
        courseType: slot.courseType,
        audience,
        durationMinutes: slot.durationMinutes,
        teacherName:
          slot.teacherId == null ? null : (lookups.teacherNames.get(slot.teacherId) ?? null),
        reason,
      };
    };
    const audienceNames = audienceNamesOf(lookups.promotions);

    return this.prisma.$transaction(
      async (tx) => {
        // Chaque semaine du fichier est reprise dans son état après la purge : seuls restent les
        // créneaux d'un enseignement d'une autre année. Les créneaux du fichier s'y ajoutent dans
        // l'ordre du fichier, et celui qui ferait dépasser la capacité est écarté, pas l'import.
        const capacity = await loadCapacityContext(tx, yearId);
        const importedWeeks = await tx.week.findMany({
          where: { id: { in: weekIds } },
          select: { id: true, name: true },
          orderBy: { number: 'asc' },
        });
        const keptSlots = await tx.slot.findMany({
          where: { weekId: { in: weekIds }, teaching: { yearId: { not: yearId } } },
          select: { ...CAPACITY_SELECT, weekId: true },
        });
        const accepted: CsvSlot[] = [];
        const skippedSlots: SkippedSlot[] = [];
        for (const week of importedWeeks) {
          const choice = selectSlotsWithinCapacity(
            capacity.promotions,
            keptSlots.filter((slot) => slot.weekId === week.id),
            slots.filter((slot) => slot.weekId === week.id),
            capacity.capacityMinutes,
          );
          accepted.push(...choice.accepted);
          for (const { slot, overload } of choice.skipped) {
            skippedSlots.push(
              skipped(slot, week.name, audienceNames(slot), overloadMessage(overload)),
            );
          }
          for (const slot of unresolved.filter((u) => u.weekId === week.id)) {
            skippedSlots.push(skipped(slot, week.name, slot.audience, slot.reason));
          }
        }

        const scope = { weekId: { in: weekIds }, teaching: { yearId } };
        await tx.slotTeacher.deleteMany({ where: { slot: scope } });
        await tx.slot.deleteMany({ where: scope });
        for (const slot of accepted) {
          await createSlot(tx, slot);
        }
        return { importedCount: accepted.length, skippedSlots };
      },
      { timeout: 30000, maxWait: 5000 },
    );
  }
}

/** Nom lisible du public d'un créneau : son sous-groupe, son groupe ou sa promotion. */
function audienceNamesOf(promotions: CsvPromotion[]): (slot: CsvSlot) => string {
  const names = new Map<string, string>();
  for (const promotion of promotions) {
    names.set(`P${promotion.id}`, promotion.name);
    for (const group of promotion.groups) {
      names.set(`G${group.id}`, group.name);
      for (const subgroup of group.subgroups) {
        names.set(`S${subgroup.id}`, subgroup.name);
      }
    }
  }
  return (slot) => {
    if (slot.subgroupId != null) return names.get(`S${slot.subgroupId}`) ?? '';
    if (slot.groupId != null) return names.get(`G${slot.groupId}`) ?? '';
    return names.get(`P${slot.promotionId}`) ?? '';
  };
}

/**
 * Créneau d'une ligne ; rien si sa matière est inconnue ou sa durée nulle ; la ligne et sa raison
 * si son public est introuvable.
 */
function slotOf(
  row: CsvRow,
  weekId: number,
  lookups: YearLookups,
): CsvSlot | UnresolvedSlot | null {
  if (!row.subject) return null;
  const { teachingId } = findTeaching(lookups.teachings, row.subject);
  if (!teachingId) return null;

  const { courseType, durationMinutes } = courseOf(row);
  if (durationMinutes <= 0) return null;

  const teacherId = findTeacher(lookups.teachers, row);
  const year = Number.parseInt(row.year ?? '', 10);
  const audience = resolveCsvAudience(lookups.promotions, year, row.group ?? '', courseType);
  if (!audience.ok) {
    return {
      weekId,
      teachingId,
      courseType,
      durationMinutes,
      teacherId,
      audience: audience.audience,
      reason: audience.reason,
    };
  }
  return {
    weekId,
    teachingId,
    courseType,
    durationMinutes,
    // Un créneau n'a qu'un public (contrainte slots_single_audience) : le plus précis
    promotionId: audience.groupId == null ? audience.promotionId : undefined,
    groupId: audience.subgroupId == null ? audience.groupId : undefined,
    subgroupId: audience.subgroupId,
    teacherId,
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
