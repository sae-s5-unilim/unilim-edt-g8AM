import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  POSTPONED_REFERENCE_MESSAGE,
  type AbsentTeacherEntry,
  type CreateTimetableEntry,
  type ListTimetableEntriesQuery,
  type PlacementOptionsResponse,
  type TimetableEntry,
  type UpdateTimetableEntry,
  type WaitingCounts,
  type WeekEntryCount,
} from '@unilim-edt/shared';
import { fromTimeOfDay } from '../../common/mappers';
import { assertTiersTemps, tiersTempsApres, touchesTiersTemps } from '../../common/tiers-temps';
import { assertWeekNotCompleted } from '../../common/week-completion';
import { withWeekLock } from '../../common/week-lock';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertLockable,
  assertPostponementAllows,
  changesAudience,
  changesPlacement,
  entryUpdateData,
  targetPlacement,
} from './entry-update';
import { findAbsentTeacherEntries } from './absent-teachers';
import {
  fullName,
  NAME_SELECT,
  PlacementContextService,
  placedTeachersOf,
} from './placement-context.service';
import {
  assertAudienceMatchesType,
  assertDurationOnGrid,
  assertPlacementAllowed,
  placementGrid,
} from './placement-rules';
import { TimetableAudienceService } from './timetable-audience.service';
import { ENTRY_INCLUDE, toEntry } from './timetable-entry.mapper';
import { countWaitingEntries } from './waiting-counts';

/**
 * Seul un cours en attente, qui n'est ni une référence ni une copie, se reporte, et vers une autre
 * semaine que la sienne.
 */
function assertPostponable(
  source: {
    weekId: number;
    weekday: string | null;
    postponedToId: number | null;
    postponedFrom: { id: number } | null;
  },
  targetWeekId: number,
): void {
  if (source.weekday !== null) {
    throw new ConflictException(
      'Seul un cours en attente peut être reporté : retirez-le d’abord de la grille.',
    );
  }
  if (source.postponedToId) {
    throw new ConflictException(POSTPONED_REFERENCE_MESSAGE);
  }
  if (source.postponedFrom) {
    throw new ConflictException(
      'Ce cours est déjà une copie : supprimez-la pour reporter l’original ailleurs.',
    );
  }
  if (targetWeekId === source.weekId) {
    throw new BadRequestException('Choisissez une autre semaine que celle du cours.');
  }
}

/**
 * Cours placés de l'emploi du temps : lecture, ajout à la main, copie, report, modification et
 * suppression. Les règles de placement sont dans `placement-rules.ts`, le chargement de ce qu'elles
 * jugent dans `PlacementContextService`, les publics dans `TimetableAudienceService`.
 */
@Injectable()
export class TimetableService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly placement: PlacementContextService,
    private readonly audiences: TimetableAudienceService,
  ) {}

  /**
   * Cours placés d'une semaine pour un public donné ou pour un enseignant.
   *
   * Un groupe voit ses propres cours et ceux de sa promotion ; un sous-groupe voit les siens,
   * ceux de son groupe et ceux de sa promotion. C'est ce que l'ancienne application faisait,
   * et c'est ce qu'attend la grille : un étudiant de sous-groupe suit bien les CM de sa
   * promotion et les TD de son groupe.
   * Un enseignant voit tous les cours où il est assigné, toutes promotions confondues.
   */
  async list(query: ListTimetableEntriesQuery): Promise<TimetableEntry[]> {
    if (query.teacherId !== undefined) {
      const rows = await this.prisma.timetableEntry.findMany({
        where: {
          ...(query.weekId !== undefined ? { weekId: query.weekId } : {}),
          OR: [
            { teachers: { some: { teacherId: query.teacherId } } },
            {
              teachers: { none: {} },
              slot: {
                OR: [
                  { teachers: { some: { teacherId: query.teacherId } } },
                  { substituteTeacherId: query.teacherId },
                ],
              },
            },
          ],
        },
        include: ENTRY_INCLUDE,
        orderBy: [{ weekId: 'asc' }, { weekday: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
      });
      return rows.map(toEntry);
    }

    const audience = await this.audiences.audienceFilter(query);
    const rows = await this.prisma.timetableEntry.findMany({
      where: { weekId: query.weekId, ...audience },
      include: ENTRY_INCLUDE,
      orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
    });
    return rows.map(toEntry);
  }

  async get(id: number): Promise<TimetableEntry> {
    const row = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
      include: ENTRY_INCLUDE,
    });
    return toEntry(row);
  }

  /** Ajoute un cours à la main, posé dans la grille ou non. */
  async create(weekId: number, input: CreateTimetableEntry): Promise<TimetableEntry> {
    await assertWeekNotCompleted(this.prisma, weekId);

    assertDurationOnGrid(input.durationMinutes);
    assertTiersTemps(input.durationMinutes, input);

    assertAudienceMatchesType(input.courseType, input.groupId, input.subgroupId);
    const { audience } = await this.audiences.resolveAudience(
      input.promotionId,
      input.groupId ?? null,
      input.subgroupId ?? null,
    );

    const weekday = input.weekday ?? null;
    const startTime = input.startTime == null ? null : fromTimeOfDay(input.startTime);

    const write = (db: Prisma.TransactionClient) =>
      db.timetableEntry.create({
        data: {
          weekId,
          promotionId: input.promotionId,
          groupId: input.groupId ?? null,
          subgroupId: input.subgroupId ?? null,
          teachingId: input.teachingId,
          courseType: input.courseType,
          durationMinutes: input.durationMinutes,
          weekday: weekday,
          startTime: startTime,
          isNeutralized: input.isNeutralized,
          isEvaluation: input.isEvaluation,
          isExtraTimeIncluded: input.isExtraTimeIncluded,
          extraTimeMinutes: input.extraTimeMinutes,
          isAutonomous: input.isAutonomous,
          isLocked: input.isLocked,
          isReplaced: input.isReplaced,
          rooms: { create: input.roomIds.map((roomId) => ({ roomId })) },
          teachers: { create: input.teacherIds.map((teacherId) => ({ teacherId })) },
        },
        include: ENTRY_INCLUDE,
      });

    // Un cours en attente ne réserve rien : il s'écrit sans verrou
    if (weekday === null || startTime === null) {
      return toEntry(await write(this.prisma));
    }

    // Un cours posé directement dans la grille passe par les mêmes contrôles qu'un déplacement.
    // La semaine est lue puis écrite sous son verrou : une réservation prise entre-temps est vue.
    const target = await this.placement.newEntryTarget(input, audience);
    const row = await withWeekLock(this.prisma, weekId, async (tx) => {
      const context = await this.placement.build(tx, weekId, target);
      // Le corps d'un ajout ne porte pas de `force` : une règle qu'on pourrait passer outre refuse aussi
      assertPlacementAllowed(context, weekday, startTime, { confirmable: false });
      return write(tx);
    });
    return toEntry(row);
  }

  /** Duplique un cours à la main, et le met dans la zone d'attente. */
  async duplicate(id: number, targetWeekId?: number): Promise<TimetableEntry> {
    const source = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
      include: {
        rooms: { select: { roomId: true } },
        teachers: { select: { teacherId: true } },
        slot: { select: { teachers: { select: { teacherId: true } }, substituteTeacherId: true } },
      },
    });
    await assertWeekNotCompleted(this.prisma, source.weekId);
    if (targetWeekId !== undefined) await assertWeekNotCompleted(this.prisma, targetWeekId);

    // La copie n'est rattachée à aucun créneau : sans enseignant direct, elle reprend ceux du
    // créneau de l'original (et son remplaçant), comme le fait l'affichage depuis #335
    const teacherIds =
      source.teachers.length > 0
        ? source.teachers.map(({ teacherId }) => teacherId)
        : [
            ...(source.slot?.teachers.map(({ teacherId }) => teacherId) ?? []),
            ...(source.slot?.substituteTeacherId ? [source.slot.substituteTeacherId] : []),
          ];

    const row = await this.prisma.timetableEntry.create({
      data: {
        weekId: targetWeekId ?? source.weekId,
        promotionId: source.promotionId,
        groupId: source.groupId,
        subgroupId: source.subgroupId,
        teachingId: source.teachingId,
        courseType: source.courseType,
        durationMinutes: source.durationMinutes,
        weekday: null,
        startTime: null,
        isNeutralized: source.isNeutralized,
        isEvaluation: source.isEvaluation,
        isExtraTimeIncluded: source.isExtraTimeIncluded,
        extraTimeMinutes: source.extraTimeMinutes,
        isAutonomous: source.isAutonomous,
        isLocked: false,
        isReplaced: source.isReplaced,
        rooms: { create: source.rooms.map(({ roomId }) => ({ roomId })) },
        // Le remplaçant peut déjà figurer parmi les enseignants : un lien en double serait refusé
        teachers: { create: [...new Set(teacherIds)].map((teacherId) => ({ teacherId })) },
      },
      include: ENTRY_INCLUDE,
    });
    return toEntry(row);
  }

  /**
   * Casse un TD en autonomie sans enseignant en autant de TP que le groupe compte de
   * sous-groupes actifs : le premier sous-groupe reprend le cours d'origine (son créneau
   * prévisionnel, sa place dans la grille et ses salles), les suivants sont ajoutés dans la zone
   * d'attente. Tous gardent le lien vers le créneau prévisionnel du TD (`splitFromSlotId`) : la
   * génération traite ainsi les TP d'un découpage ensemble, sans recréer le TD.
   */
  async splitToTp(id: number): Promise<TimetableEntry[]> {
    // La semaine d'un cours ne change jamais : on peut la lire avant de prendre son verrou
    const { weekId } = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
      select: { weekId: true },
    });
    await assertWeekNotCompleted(this.prisma, weekId);
    return withWeekLock(this.prisma, weekId, (tx) => this.splitWithinLock(tx, id));
  }

  /** Découpe un TD en TP, la semaine étant verrouillée. */
  private async splitWithinLock(
    db: Prisma.TransactionClient,
    id: number,
  ): Promise<TimetableEntry[]> {
    const source = await db.timetableEntry.findUniqueOrThrow({
      where: { id },
      include: {
        teachers: { select: { teacherId: true } },
        slot: {
          select: { teachers: { select: { teacherId: true } }, substituteTeacherId: true },
        },
        postponedFrom: { select: { id: true } },
      },
    });
    // Mêmes refus (409) que les autres écritures sur un cours reporté ou sur une copie
    if (source.postponedToId) {
      throw new ConflictException(POSTPONED_REFERENCE_MESSAGE);
    }
    if (source.postponedFrom) {
      throw new ConflictException('Ce cours est un report : il ne peut pas être cassé en TP.');
    }
    if (source.courseType !== 'TD') {
      throw new BadRequestException('Seul un cours de TD peut être cassé en TP.');
    }
    if (source.isEvaluation) {
      throw new BadRequestException('Une évaluation ne peut pas être cassée en TP.');
    }
    if (source.groupId === null || source.subgroupId !== null) {
      throw new BadRequestException('Ce TD doit être rattaché à un groupe pour être cassé en TP.');
    }
    const hasTeachers =
      source.teachers.length > 0 ||
      (source.slot?.teachers.length ?? 0) > 0 ||
      Boolean(source.slot?.substituteTeacherId);
    if (hasTeachers) {
      throw new BadRequestException('Un TD avec enseignant ne peut pas être cassé en TP.');
    }
    if (!source.isAutonomous) {
      throw new BadRequestException('Seul un TD en autonomie peut être cassé en TP.');
    }

    // Même ordre que le solveur (`load_promotion_tree`) ; un sous-groupe archivé n'a plus de cours
    const subgroups = await db.subgroup.findMany({
      where: { groupId: source.groupId, archived: false },
      orderBy: { name: 'asc' },
      select: { id: true },
    });
    const [firstSubgroup, ...otherSubgroups] = subgroups;
    if (!firstSubgroup || otherSubgroups.length === 0) {
      throw new BadRequestException(
        'Ce groupe doit contenir au moins deux sous-groupes actifs pour être cassé en TP.',
      );
    }

    // Le public se réduit à un sous-groupe du groupe, à la même place : aucun nouveau conflit
    const updatedFirst = await db.timetableEntry.update({
      where: { id },
      data: {
        courseType: 'TP',
        groupId: null,
        subgroupId: firstSubgroup.id,
        isAutonomous: true,
        splitFromSlotId: source.slotId,
      },
      include: ENTRY_INCLUDE,
    });

    // Les suivants l'un après l'autre : une transaction interactive n'exécute qu'une requête à la fois
    const parts = [updatedFirst];
    for (const subgroup of otherSubgroups) {
      parts.push(
        await db.timetableEntry.create({
          data: {
            weekId: source.weekId,
            promotionId: source.promotionId,
            groupId: null,
            subgroupId: subgroup.id,
            teachingId: source.teachingId,
            courseType: 'TP',
            durationMinutes: source.durationMinutes,
            weekday: null,
            startTime: null,
            isNeutralized: source.isNeutralized,
            isEvaluation: false,
            isAutonomous: true,
            isLocked: false,
            isReplaced: source.isReplaced,
            splitFromSlotId: source.slotId,
          },
          include: ENTRY_INCLUDE,
        }),
      );
    }

    return parts.map(toEntry);
  }

  /**
   * Reporte un cours en attente à une autre semaine : une copie, en attente aussi, est créée dans
   * la semaine cible et le cours d'origine reste en place comme référence, gelée tant que la copie
   * existe. Seul un cours en attente est reportable, une copie ne l'est pas (pas de report de
   * report : on supprime la copie, ce qui dégèle la référence, puis on reporte de nouveau).
   */
  async postpone(id: number, targetWeekId: number): Promise<TimetableEntry> {
    const source = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
      include: {
        week: { select: { yearId: true } },
        postponedFrom: { select: { id: true } },
      },
    });
    // Reporter touche la semaine d'origine (référence gelée) comme la semaine cible (copie)
    await assertWeekNotCompleted(this.prisma, source.weekId);

    assertPostponable(source, targetWeekId);
    const target = await this.prisma.week.findUnique({
      where: { id: targetWeekId },
      select: { yearId: true },
    });
    if (!target || target.yearId !== source.week.yearId) {
      throw new NotFoundException('Semaine introuvable pour cette année.');
    }

    const copy = await this.duplicate(id, targetWeekId);
    await this.prisma.timetableEntry.update({
      where: { id },
      data: { postponedToId: copy.id },
    });
    return this.get(copy.id);
  }

  async update(id: number, input: UpdateTimetableEntry): Promise<TimetableEntry> {
    // La semaine d'un cours ne change jamais : on peut la lire avant de prendre son verrou
    const { weekId } = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
      select: { weekId: true },
    });
    await assertWeekNotCompleted(this.prisma, weekId);
    return withWeekLock(this.prisma, weekId, (tx) => this.updateWithinLock(tx, id, input));
  }

  /** Modifie un cours, la semaine étant verrouillée : tout ce qui est lu ici est à jour. */
  private async updateWithinLock(
    db: Prisma.TransactionClient,
    id: number,
    input: UpdateTimetableEntry,
  ): Promise<TimetableEntry> {
    // Relu sous le verrou : une modification simultanée du même cours est déjà enregistrée
    const existing = await db.timetableEntry.findUniqueOrThrow({
      where: { id },
      include: {
        postponedFrom: { select: { id: true } },
        teachers: { select: { teacherId: true } },
      },
    });
    assertPostponementAllows(existing, input);

    // Vérifiée avant le placement : une durée invalide n'a pas à être évaluée
    if (input.durationMinutes !== undefined) {
      assertDurationOnGrid(input.durationMinutes);
    }
    if (touchesTiersTemps(input)) {
      const after = tiersTempsApres(existing, input);
      assertTiersTemps(after.durationMinutes, after.cours);
    }

    const target = targetPlacement(existing, input);
    const isPlaced = target.weekday != null && target.startTime != null;
    assertLockable(input, isPlaced);

    // Changer de public : le nouveau doit être de la même promotion que le cours
    const newAudience = changesAudience(input)
      ? await this.audiences.resolveAudience(
          existing.promotionId,
          input.groupId ?? null,
          input.subgroupId ?? null,
        )
      : undefined;
    if (newAudience) {
      assertAudienceMatchesType(existing.courseType, newAudience.groupId, newAudience.subgroupId);
    }

    if (changesPlacement(input) && target.weekday != null && target.startTime != null) {
      // On évalue le créneau avec la durée, les enseignants et les salles demandés
      const context = await this.placement.forEntry(db, existing.weekId, id, {
        ...input,
        audience: newAudience?.audience,
      });
      assertPlacementAllowed(context, target.weekday, fromTimeOfDay(target.startTime), {
        confirmable: true,
        force: input.force,
      });
    }

    const row = await db.timetableEntry.update({
      where: { id },
      data: entryUpdateData(input, isPlaced, newAudience),
      include: ENTRY_INCLUDE,
    });
    return toEntry(row);
  }

  async remove(id: number): Promise<void> {
    const existing = await this.prisma.timetableEntry.findUniqueOrThrow({
      where: { id },
      select: { weekId: true, postponedToId: true },
    });
    await assertWeekNotCompleted(this.prisma, existing.weekId);
    if (existing.postponedToId) {
      throw new ConflictException(POSTPONED_REFERENCE_MESSAGE);
    }
    await this.prisma.timetableEntry.delete({ where: { id } });
  }

  /**
   * Nombre de cours en attente (sans jour ni heure) d'une semaine, par public.
   *
   * Chaque public compte ce que la zone d'attente affiche quand on le choisit (mêmes règles que
   * `audienceFilter`), voir `countWaitingEntries`. Les nombres ne s'additionnent pas.
   */
  async waitingCounts(weekId: number): Promise<WaitingCounts> {
    const week = await this.prisma.week.findUniqueOrThrow({
      where: { id: weekId },
      select: { yearId: true },
    });

    const [rows, groups] = await Promise.all([
      this.prisma.timetableEntry.groupBy({
        by: ['promotionId', 'groupId', 'subgroupId'],
        // Une référence reportée ne compte plus : seule sa copie est à placer
        where: { weekId, weekday: null, postponedToId: null },
        _count: { _all: true },
      }),
      this.prisma.group.findMany({
        where: { promotion: { yearId: week.yearId } },
        select: { id: true, promotionId: true, subgroups: { select: { id: true } } },
      }),
    ]);

    return countWaitingEntries(
      rows.map((row) => ({
        promotionId: row.promotionId,
        groupId: row.groupId,
        subgroupId: row.subgroupId,
        count: row._count._all,
      })),
      groups,
    );
  }

  /**
   * Cours posés dans la grille alors qu'un de leurs enseignants est indisponible : l'absence a été
   * saisie après le placement, ou le placement a été confirmé malgré elle. Rien n'est déplacé.
   */
  async absentTeachers(weekId: number): Promise<AbsentTeacherEntry[]> {
    await this.prisma.week.findUniqueOrThrow({ where: { id: weekId }, select: { id: true } });

    const teacherLink = {
      select: { teacherId: true, teacher: { select: NAME_SELECT } },
    } as const;
    const rows = await this.prisma.timetableEntry.findMany({
      where: { weekId, weekday: { not: null }, startTime: { not: null } },
      include: {
        teachers: teacherLink,
        teaching: { select: { title: true } },
        promotion: { select: { name: true } },
        group: { select: { name: true } },
        subgroup: { select: { name: true } },
        slot: {
          select: {
            teachers: teacherLink,
            substituteTeacherId: true,
            substituteTeacher: { select: NAME_SELECT },
          },
        },
      },
      orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
    });
    const courses = rows.flatMap(({ weekday, startTime, ...row }) =>
      weekday === null || startTime === null
        ? []
        : [
            {
              ...row,
              weekday,
              startTime,
              title: row.teaching.title,
              audience: row.subgroup?.name ?? row.group?.name ?? row.promotion.name,
              teachers: placedTeachersOf(row).map((link) => ({
                id: link.teacherId,
                name: link.teacher ? fullName(link.teacher) : '',
              })),
            },
          ],
    );
    const rules = await this.prisma.teacherAvailability.findMany({
      where: {
        teacherId: { in: courses.flatMap((course) => course.teachers.map(({ id }) => id)) },
        OR: [{ weekId: null }, { weekId }],
      },
    });
    return findAbsentTeacherEntries(courses, rules);
  }

  /**
   * Cours posés et en attente d'une promotion, semaine par semaine, pour toute l'année : alimente
   * les repères du sélecteur de semaine. Comptés en base, deux requêtes quelle que soit l'année.
   */
  async weekEntryCounts(yearId: number, promotionId: number): Promise<WeekEntryCount[]> {
    const [weeks, promotion] = await Promise.all([
      this.prisma.week.findMany({
        where: { yearId },
        orderBy: { number: 'asc' },
        select: { id: true },
      }),
      this.prisma.promotion.findUnique({ where: { id: promotionId }, select: { yearId: true } }),
      // Année inconnue : 404, plutôt qu'une liste vide
      this.prisma.year.findUniqueOrThrow({ where: { id: yearId }, select: { id: true } }),
    ]);
    if (promotion?.yearId !== yearId) {
      throw new NotFoundException('Promotion introuvable dans cette année.');
    }

    const weekIds = weeks.map((week) => week.id);
    const [placed, waiting] = await Promise.all([
      this.prisma.timetableEntry.groupBy({
        by: ['weekId'],
        where: { promotionId, weekId: { in: weekIds }, weekday: { not: null } },
        _count: { _all: true },
      }),
      this.prisma.timetableEntry.groupBy({
        by: ['weekId'],
        // Une référence reportée ne compte plus : seule sa copie est à placer
        where: { promotionId, weekId: { in: weekIds }, weekday: null, postponedToId: null },
        _count: { _all: true },
      }),
    ]);
    const countsOf = (rows: Array<{ weekId: number; _count: { _all: number } }>) =>
      new Map(rows.map((row) => [row.weekId, row._count._all]));
    const placedByWeek = countsOf(placed);
    const waitingByWeek = countsOf(waiting);
    return weekIds.map((weekId) => ({
      weekId,
      placed: placedByWeek.get(weekId) ?? 0,
      waiting: waitingByWeek.get(weekId) ?? 0,
    }));
  }

  /**
   * Plages où un cours peut être déplacé dans une semaine (#58).
   *
   * Évalue pour chaque créneau de 30 min les contraintes suivantes :
   * - Horaires autorisés de l'établissement (8h00 - 19h30 la semaine, 8h00 - 12h00 le samedi)
   * - Pause repas obligatoire d'au moins 1h continue entre 12h00 et 14h00 (étudiants et enseignants)
   * - Pas de conflit d'étudiants (ex. un CM et un TD de la même promotion ne peuvent avoir lieu en même temps)
   * - Un enseignant ne peut pas avoir deux cours en même temps
   * - Indisponibilités strictes des enseignants (règles UNAVAILABLE et AVAILABLE)
   * - Salles disponibles (si le cours est assigné à des salles)
   *
   * `reasons` explique chaque créneau refusé : une phrase par règle enfreinte, dans l'ordre de
   * `findViolations`, qui nomme le cours qui gêne.
   */
  async placementOptions(weekId: number, timetableId: number): Promise<PlacementOptionsResponse> {
    // Simple affichage : lu sans verrou
    const context = await this.placement.forEntry(this.prisma, weekId, timetableId);
    return { ...placementGrid(context), duration: context.duration };
  }
}
