/**
 * Traduction entre le format de la nouvelle API (types de @unilim-edt/shared, en camelCase)
 * et les types historiques du front (types/models, en snake_case).
 *
 * C'est une couche de transition : les composants n'ont pas eu à changer lors du passage à
 * la nouvelle API. L'axe « Front » pourra les faire utiliser directement les types partagés,
 * puis supprimer ce fichier.
 */
import type {
  Availability,
  AvailabilityKind,
  AvailabilityNature,
  CreateAvailability,
  Teacher as ApiTeacher,
  Teaching as ApiTeaching,
  TimetableEntry,
  User as ApiUser,
  Weekday,
  Year,
} from '@unilim-edt/shared';
import { SlotType } from '@/types/models/calendars';
import type { EdtEvent, EdtEventType } from '@/types/models/edt';
import { type Period, PeriodType } from '@/types/models/periods';
import type { Room } from '@/types/models/rooms';
import type { Teacher, User } from '@/types/models/teachers';
import type { Teaching } from '@/types/models/teachings';

const WEEKDAYS: Weekday[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
type DayIdEnum = '0' | '1' | '2' | '3' | '4' | '5';

/** Plage saisie, au format historique du front (« disponibilités » qui sont des indisponibilités). */
export interface LegacyAvailability {
  id?: number;
  week_id: number | null;
  week_ids?: number[];
  day_id_enum: DayIdEnum;
  available_from: string;
  available_to: string;
  is_recurring?: boolean;
  kind?: AvailabilityKind;
  nature?: AvailabilityNature;
  series_id?: string | null;
  /** Motif facultatif de l'indisponibilité, affiché quand elle grise une salle ou un enseignant. */
  reason?: string | null;
}

export const toLegacyAvailability = (a: Availability): LegacyAvailability & { id: number } => ({
  id: a.id,
  week_id: a.weekId,
  day_id_enum: String(WEEKDAYS.indexOf(a.weekday)) as DayIdEnum,
  available_from: a.startTime,
  available_to: a.endTime,
  is_recurring: Boolean(a.recurrent) || a.weekId === null,
  kind: a.kind,
  nature: a.nature,
  series_id: a.seriesId ?? null,
  reason: a.reason ?? null,
});

/**
 * Regroupe les indisponibilités reçues de l'API :
 * Les lignes appartenant à une même série récurrente sont fusionnées en une seule règle pour l'écran.
 * Les règles exceptionnelles (liées à une semaine spécifique) sont conservées individuellement.
 */
export function groupAvailabilitiesToLegacy(
  availabilities: Availability[],
): (LegacyAvailability & { id: number })[] {
  const result: (LegacyAvailability & { id: number })[] = [];
  const seriesMap = new Map<string, LegacyAvailability & { id: number }>();

  for (const a of availabilities) {
    const isRecurrent = Boolean(a.recurrent) || a.weekId === null;
    if (isRecurrent) {
      const groupKey = a.seriesId ?? `${a.weekday}-${a.startTime}-${a.endTime}`;
      const existing = seriesMap.get(groupKey);
      if (existing) {
        if (a.weekId !== null) {
          if (!existing.week_ids) {
            existing.week_ids = existing.week_id !== null ? [existing.week_id] : [];
          }
          if (!existing.week_ids.includes(a.weekId)) {
            existing.week_ids.push(a.weekId);
          }
        }
      } else {
        const item: LegacyAvailability & { id: number } = {
          id: a.id,
          week_id: null,
          week_ids: a.weekId !== null ? [a.weekId] : [],
          day_id_enum: String(WEEKDAYS.indexOf(a.weekday)) as DayIdEnum,
          available_from: a.startTime,
          available_to: a.endTime,
          is_recurring: true,
          kind: a.kind,
          series_id: a.seriesId ?? null,
          nature: a.nature ?? 'STRICT',
          reason: a.reason ?? null,
        };
        seriesMap.set(groupKey, item);
        result.push(item);
      }
    } else {
      result.push(toLegacyAvailability(a));
    }
  }

  return result;
}

export const fromLegacyAvailability = (a: LegacyAvailability): CreateAvailability => {
  const isRecurring = Boolean(a.is_recurring) || a.week_id == null;
  return {
    weekId: isRecurring ? (a.week_id ?? null) : Number(a.week_id),
    recurrent: isRecurring,
    seriesId: a.series_id ?? undefined,
    kind: a.kind ?? 'UNAVAILABLE',
    nature: a.nature ?? 'STRICT',
    weekday: WEEKDAYS[Number(a.day_id_enum)] ?? 'MONDAY',
    startTime: a.available_from.slice(0, 5),
    endTime: a.available_to.slice(0, 5),
    // Un motif vide n'est pas un motif : l'API garde alors « sans motif »
    reason: a.reason?.trim() ? a.reason.trim() : null,
  };
};

export const toPeriods = (year: Year): Period[] =>
  year.periods.map((p) => ({
    id: p.id,
    name: `${year.periodicity === 'SEMESTER' ? 'Semestre' : 'Trimestre'} ${p.number}`,
    type: year.periodicity === 'SEMESTER' ? PeriodType.SEMESTER : PeriodType.TRIMESTER,
  }));

export const toLegacyUser = (u: ApiUser): User & { role: ApiUser['role'] } => ({
  id: u.id,
  name: `${u.firstName} ${u.lastName}`,
  acronym: u.acronym,
  username: u.username,
  firstname: u.firstName,
  lastname: u.lastName,
  email: u.email,
  roleId: 0,
  role: u.role,
});

export const toLegacyTeacher = (t: ApiTeacher): Teacher => ({
  id: t.id,
  name: `${t.firstName} ${t.lastName}`,
  acronym: t.acronym,
  code: t.acronym,
  firstname: t.firstName,
  lastname: t.lastName,
  category: t.category,
  user: {
    id: t.userId,
    name: `${t.firstName} ${t.lastName}`,
    acronym: t.acronym,
    username: '',
    firstname: t.firstName,
    lastname: t.lastName,
    email: '',
    roleId: 0,
  },
});

export const toLegacyTeaching = (t: ApiTeaching, periods: Period[] = []): Teaching => {
  const period = periods.find((p) => p.id === t.periodId);
  return {
    id: t.id,
    name: t.title,
    title: t.title,
    period,
    promotion_id: t.promotionId,
    apogee_code: t.apogeeCode,
    year_id: t.yearId,
    initial_cm: t.cm.initial,
    continuing_cm: t.cm.continued ?? undefined,
    initial_td: t.td.initial,
    continuing_td: t.td.continued ?? undefined,
    initial_tp: t.tp.initial,
    continuing_tp: t.tp.continued ?? undefined,
    semester: period ? (period.type === PeriodType.SEMESTER ? t.periodId : null) : t.periodId,
    trimester: period?.type === PeriodType.TRIMESTER ? t.periodId : null,
    cm_requires_computers: t.cmRequiresComputers,
    td_requires_computers: t.tdRequiresComputers,
    tp_requires_computers: t.tpRequiresComputers,
    cmRequiresComputers: t.cmRequiresComputers,
    tdRequiresComputers: t.tdRequiresComputers,
    tpRequiresComputers: t.tpRequiresComputers,
    allowsAutonomy: t.allowsAutonomy,
  };
};

/** Enseignement saisi dans les formulaires -> corps attendu par l'API. */
export function fromLegacyTeaching(t: Partial<Teaching>) {
  const promotionId = t.promotion_id ?? null;
  // Un enseignement sur toute l'année d'une promotion n'a pas de période.
  const periodId =
    promotionId === null ? (t.period?.id ?? t.semester ?? t.trimester ?? null) : null;
  return {
    apogeeCode: String(t.apogee_code ?? ''),
    title: String(t.title ?? t.name ?? ''),
    periodId: typeof periodId === 'number' ? periodId : null,
    promotionId,
    cm: { initial: Number(t.initial_cm ?? 0), continued: t.continuing_cm ?? null },
    td: { initial: Number(t.initial_td ?? 0), continued: t.continuing_td ?? null },
    tp: { initial: Number(t.initial_tp ?? 0), continued: t.continuing_tp ?? null },
    cmRequiresComputers: t.cmRequiresComputers ?? t.cm_requires_computers ?? false,
    tdRequiresComputers: t.tdRequiresComputers ?? t.td_requires_computers ?? false,
    tpRequiresComputers: t.tpRequiresComputers ?? t.tp_requires_computers ?? true,
    allowsAutonomy: t.allowsAutonomy ?? false,
  };
}

// ---------------------------------------------------------------------------
// Emploi du temps
// ---------------------------------------------------------------------------

/** Jour de la semaine -> indice attendu par les grilles (0 = lundi). */
export const weekdayToIndex = (weekday: Weekday | null): number =>
  weekday === null ? -1 : WEEKDAYS.indexOf(weekday);

/** Indice d'une grille -> jour de la semaine attendu par l'API. */
export const indexToWeekday = (index: number | null | undefined): Weekday | null =>
  index === null || index === undefined ? null : (WEEKDAYS[index] ?? null);

/**
 * Cours placé, au format historique des grilles d'emploi du temps.
 *
 * Les salles et les enseignants n'arrivent qu'avec ce dont les grilles se servent (nom,
 * trigramme) : les champs que l'API ne renvoie plus sont remplis de valeurs neutres.
 */
/** Type d'un cours de l'emploi du temps sous la forme du calendrier ; CM si le type est absent. */
export const toSlotType = (type: EdtEventType | undefined): SlotType =>
  Object.values(SlotType).find((slotType) => slotType === type) ?? SlotType.CM;

export function toLegacyEdtEvent(entry: TimetableEntry): EdtEvent {
  const rooms = entry.rooms.map((room): Room => ({
    id: room.id,
    name: room.name,
    seat_capacity: 0,
    computer_capacity: 0,
    exam_capacity: 0,
  }));

  const teachers = entry.teachers.map(
    (teacher): Teacher =>
      ({
        id: teacher.id,
        name: `${teacher.firstName} ${teacher.lastName}`,
        acronym: teacher.acronym,
        code: teacher.acronym,
        firstname: teacher.firstName,
        lastname: teacher.lastName,
        // Les grilles affichent le trigramme par `teacher.user.acronym`.
        user: {
          id: teacher.id,
          username: teacher.acronym.toLowerCase(),
          acronym: teacher.acronym,
          firstname: teacher.firstName,
          lastname: teacher.lastName,
        },
      }) as unknown as Teacher,
  );

  return {
    id: entry.id,
    week_id: entry.weekId,
    slot_id: entry.slotId,
    promotion_id: entry.promotionId,
    day_id: weekdayToIndex(entry.weekday),
    start_time: entry.startTime ?? undefined,
    duration: entry.durationMinutes,
    group_id: entry.groupId ?? undefined,
    subgroup_id: entry.subgroupId ?? undefined,
    teaching_id: entry.teachingId,
    is_neutralized: entry.isNeutralized,
    is_evaluation: entry.isEvaluation,
    is_extra_time_included: entry.isExtraTimeIncluded,
    extra_time_minutes: entry.extraTimeMinutes,
    is_replaced: entry.isReplaced,
    is_autonomous: entry.isAutonomous,
    is_locked: entry.isLocked,
    unplaced_reason: entry.unplacedReason,
    postponement: entry.postponement,
    type: entry.courseType,
    rooms,
    teachers,
    teaching: {
      id: entry.teaching.id,
      // Les grilles lisent `title`, le reste du front `name` : les deux sont fournis.
      name: entry.teaching.title,
      title: entry.teaching.title,
      apogee_code: entry.teaching.apogeeCode,
    } as unknown as Teaching,
    group: entry.group === null ? undefined : { ...entry.group },
    subgroup: entry.subgroup === null ? undefined : { ...entry.subgroup },
    promotion: entry.promotion ? { id: entry.promotion.id, name: entry.promotion.name } : undefined,
    created_at: '',
    updated_at: '',
  };
}

/** Déplacement d'un cours, tel que l'API l'attend. */
export function toPlacementPayload(placement: {
  dayIndex?: number | null;
  startTime?: string | null;
  duration?: number;
}): Record<string, unknown> {
  const body: Record<string, unknown> = {
    weekday: indexToWeekday(placement.dayIndex),
    startTime: placement.startTime ?? null,
  };
  if (placement.duration !== undefined) {
    body.durationMinutes = placement.duration;
  }
  return body;
}
