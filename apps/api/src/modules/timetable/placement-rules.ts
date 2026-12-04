import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  PLACEMENT_CONFIRMATION_MESSAGE,
  SATURDAY_CLOSING_TIME,
  timeOfDayToMinutes,
  dureeReservee,
  type CourseType,
  type PlacementOptionsResponse,
} from '@unilim-edt/shared';
import {
  type AvailabilityRule,
  type MinuteRange,
  toUnavailableRanges,
} from '../../common/availability';
import { Weekday } from '../../generated/prisma/enums';

/**
 * Règles de placement d'un cours dans l'emploi du temps : horaires de l'établissement, jours
 * fériés, pause déjeuner, chevauchements et indisponibilités. Tout est pur : ce qu'il faut savoir
 * de la semaine est chargé une fois dans un `PlacementContext` (`PlacementContextService`).
 */

/** Pas de la grille : un cours commence et dure par tranches de 30 min. */
const SLOT_MINUTES = 30;
/** Ouverture de l'établissement (08:00), tous les jours. */
const OPENING_MINUTES = 8 * 60;
/** Fermeture du lundi au vendredi (19:30). */
const WEEKDAY_CLOSING_MINUTES = 19 * 60 + 30;
/** Fermeture du samedi (13:00), commune avec le front et le solveur (#232). */
const SATURDAY_CLOSING_MINUTES = timeOfDayToMinutes(SATURDAY_CLOSING_TIME);

export const EVALUATED_WEEKDAYS: Weekday[] = [
  Weekday.MONDAY,
  Weekday.TUESDAY,
  Weekday.WEDNESDAY,
  Weekday.THURSDAY,
  Weekday.FRIDAY,
  Weekday.SATURDAY,
];

const WEEKDAY_OFFSETS: Record<Weekday, number> = {
  MONDAY: 0,
  TUESDAY: 1,
  WEDNESDAY: 2,
  THURSDAY: 3,
  FRIDAY: 4,
  SATURDAY: 5,
};

export interface EntryAudience {
  promotionId: number;
  groupId: number | null;
  subgroupId: number | null;
  level: 'promotion' | 'group' | 'subgroup';
}

/** Cours déjà posé, ses heures ramenées en minutes depuis minuit. */
export interface PlacedEntry extends MinuteRange {
  weekday: Weekday;
  audience: EntryAudience;
  teacherIds: number[];
  roomIds: number[];
  /** De quoi nommer ce cours quand il empêche un placement. */
  label: PlacedEntryLabel;
}

export interface PlacedEntryLabel {
  title: string;
  courseType: string;
  /** Nom du public : « G1A », « G1 » ou « BUT1 ». */
  audienceName: string;
  teachers: string[];
  /** Fin de la durée normale ; `end` va jusqu'au bout du tiers temps d'une évaluation. */
  end: number;
}

/** Tout ce qu'il faut pour juger un créneau, chargé une seule fois par requête. */
export interface PlacementContext {
  audience: EntryAudience;
  teachers: Array<{ id: number; name: string }>;
  rooms: Array<{ id: number; name: string }>;
  duration: number;
  /** Fenêtre de la pause déjeuner de l'année, en minutes depuis minuit (#232). */
  lunch: MinuteRange;
  /** Durée libre d'affilée à garder dans cette fenêtre. */
  lunchMinutes: number;
  /** Une évaluation au tiers temps ajouté occupe le créneau au-delà de `duration`. */
  isEvaluation: boolean;
  isExtraTimeIncluded: boolean;
  extraTimeMinutes: number | null;
  weekEntries: PlacedEntry[];
  teacherAvailabilities: Array<
    AvailabilityRule & { teacherId: number; weekday: Weekday; nature: string }
  >;
  roomAvailabilities: Array<
    AvailabilityRule & { roomId: number; weekday: Weekday; nature: string }
  >;
  weekStartDate?: Date | null;
  holidays?: Array<{ name: string; startDate: Date; endDate: Date; isActive: boolean }>;
}

/** Cours à évaluer, enregistré ou pas encore créé. */
export type PlacementTarget = Pick<
  PlacementContext,
  | 'audience'
  | 'teachers'
  | 'rooms'
  | 'duration'
  | 'isEvaluation'
  | 'isExtraTimeIncluded'
  | 'extraTimeMinutes'
> & {
  yearId: number;
};

/** Valeurs d'une modification pas encore enregistrée, à évaluer à la place de celles du cours. */
export interface PlacementOverrides {
  durationMinutes?: number;
  teacherIds?: number[];
  roomIds?: number[];
  /** Nouveau public du cours, quand la modification en change. */
  audience?: EntryAudience;
  isEvaluation?: boolean;
  isExtraTimeIncluded?: boolean;
  extraTimeMinutes?: number | null;
}

/**
 * Une règle enfreinte par un placement. `forceable` : l'utilisateur peut passer outre après
 * confirmation ; les autres règles refusent le placement quoi qu'il arrive.
 */
export interface Violation {
  message: string;
  forceable: boolean;
}

/**
 * Le type d'un cours fixe son public, comme pour un créneau prévisionnel : un CM vise la promotion,
 * un TD un groupe, un TP un sous-groupe, une SAE n'importe lequel.
 */
export function assertAudienceMatchesType(
  courseType: CourseType,
  groupId: number | null | undefined,
  subgroupId: number | null | undefined,
): void {
  const hasGroup = groupId != null;
  const hasSubgroup = subgroupId != null;

  if (courseType === 'CM' && (hasGroup || hasSubgroup)) {
    throw new BadRequestException(
      'On ne peut pas attribuer un cours CM à un groupe ou à un sous-groupe.',
    );
  }
  if (courseType === 'TD' && !hasGroup) {
    throw new BadRequestException(
      'On ne peut pas attribuer un cours TD à une promotion ou à un sous-groupe.',
    );
  }
  if (courseType === 'TP' && !hasSubgroup) {
    throw new BadRequestException(
      'On ne peut pas attribuer un cours TP à une promotion ou à un groupe.',
    );
  }
}

/** Un cours dure par tranches de 30 min. */
export function assertDurationOnGrid(durationMinutes: number): void {
  if (durationMinutes % SLOT_MINUTES) {
    throw new BadRequestException(
      `La durée du cours n'est pas un multiple de ${SLOT_MINUTES} minutes.`,
    );
  }
}

/**
 * Refuse un créneau hors de la grille ou qui enfreint une règle, une phrase par règle dans `details`.
 * Quand il ne reste que des règles qu'on peut passer outre (`forceable`) et que le cours peut être
 * confirmé (`confirmable`), répond 409 pour demander confirmation, sauf si `force` est vrai.
 */
export function assertPlacementAllowed(
  context: PlacementContext,
  weekday: Weekday,
  startTime: Date,
  options: { confirmable: boolean; force?: boolean },
): void {
  const startMinutes = toMinutes(startTime);
  // La grille avance par demi-heure : un autre horaire n'y figure pas
  if (startMinutes % SLOT_MINUTES) {
    throw new BadRequestException("L'heure de début doit tomber sur l'heure ou la demi-heure.");
  }
  const violations = findViolations(context, weekday, startMinutes);
  if (violations.length === 0) {
    return;
  }
  const details = violations.map((violation) => ({
    path: 'startTime',
    message: violation.message,
  }));
  if (!options.confirmable || violations.some((violation) => !violation.forceable)) {
    throw new BadRequestException({ message: 'Créneau refusé', details });
  }
  if (options.force !== true) {
    throw new ConflictException({ message: PLACEMENT_CONFIRMATION_MESSAGE, details });
  }
}

export function audienceOf(entry: {
  promotionId: number;
  groupId: number | null;
  subgroupId: number | null;
  subgroup: { groupId: number } | null;
}): EntryAudience {
  return {
    promotionId: entry.promotionId,
    groupId: entry.groupId ?? entry.subgroup?.groupId ?? null,
    subgroupId: entry.subgroupId,
    level: entry.subgroupId !== null ? 'subgroup' : entry.groupId !== null ? 'group' : 'promotion',
  };
}

export function hasAudienceConflict(a: EntryAudience, b: EntryAudience): boolean {
  if (a.promotionId !== b.promotionId) {
    return false;
  }
  if (a.level === 'promotion' || b.level === 'promotion') {
    return true;
  }
  if (a.groupId === b.groupId && a.groupId !== null) {
    if (a.level === 'group' || b.level === 'group') {
      return true;
    }
    return a.subgroupId === b.subgroupId;
  }
  return false;
}

/** Ce que chaque règle doit savoir du créneau évalué. */
interface Candidate {
  context: PlacementContext;
  weekday: Weekday;
  /** Créneau occupé, tiers temps compris pour une évaluation. */
  target: MinuteRange;
  /** Autres cours de la journée. */
  dayEntries: PlacedEntry[];
  /** Cours de la journée qui ont des étudiants en commun avec le cours évalué. */
  studentEntries: PlacedEntry[];
}

const overlaps = (a: MinuteRange, b: MinuteRange): boolean =>
  Math.max(a.start, b.start) < Math.min(a.end, b.end);

const teacherEntries = (candidate: Candidate, teacherId: number): PlacedEntry[] =>
  candidate.dayEntries.filter((entry) => entry.teacherIds.includes(teacherId));

/** Seules les plages strictes bloquent un placement ; les flexibles sont des souhaits (#300). */
export const strictRules = <Rule extends { weekday: Weekday; nature: string }>(
  rules: Rule[],
  weekday: Weekday,
): Rule[] => rules.filter((rule) => rule.weekday === weekday && rule.nature === 'STRICT');

const refusal = (message: string): Violation => ({ message, forceable: false });

/** 0. Jours fériés ou chômés. */
function holidayViolations({ context, weekday }: Candidate): Violation[] {
  const { weekStartDate, holidays } = context;
  if (!weekStartDate || !holidays || holidays.length === 0) {
    return [];
  }
  const dayDate = new Date(weekStartDate);
  dayDate.setUTCDate(dayDate.getUTCDate() + WEEKDAY_OFFSETS[weekday]);
  const dayTime = dayDate.getTime();
  const holiday = holidays.find(
    (h) =>
      h.isActive &&
      dayTime >= new Date(h.startDate).getTime() &&
      dayTime <= new Date(h.endDate).getTime(),
  );
  if (!holiday) {
    return [];
  }
  const dateStr = dayDate.toISOString().slice(0, 10);
  return [
    refusal(
      `Le ${dateStr} est un jour férié ou chômé (${holiday.name}). Aucun cours ne peut être placé ce jour-là.`,
    ),
  ];
}

/** 1. Horaires de l'établissement. */
function openingHoursViolations({ weekday, target }: Candidate): Violation[] {
  if (target.start >= OPENING_MINUTES && target.end <= closingMinutesOf(weekday)) {
    return [];
  }
  return [
    refusal(
      weekday === Weekday.SATURDAY
        ? `Le cours finirait après la fermeture de l’établissement le samedi (${SATURDAY_CLOSING_TIME}).`
        : 'Le cours finirait après la fermeture de l’établissement (19:30).',
    ),
  ];
}

/**
 * 2. Pause déjeuner de l'année, du lundi au vendredi : les étudiants et chaque enseignant
 * gardent au moins `lunchMinutes` libres d'affilée dans la fenêtre (#232). Le samedi n'en a pas.
 */
function lunchBreakViolations(candidate: Candidate): Violation[] {
  const { context, weekday, target, studentEntries } = candidate;
  if (weekday === Weekday.SATURDAY) {
    return [];
  }
  const { lunch, lunchMinutes } = context;
  const pause = `${formatDuration(lunchMinutes)} de pause déjeuner entre ${formatMinutes(lunch.start)} et ${formatMinutes(lunch.end)}`;
  const violations: Violation[] = [];
  if (!keepsLunchBreak([...studentEntries, target], lunch, lunchMinutes)) {
    violations.push(refusal(`Les étudiants n’auraient plus ${pause}.`));
  }
  for (const teacher of context.teachers) {
    const busy = [...teacherEntries(candidate, teacher.id), target];
    if (!keepsLunchBreak(busy, lunch, lunchMinutes)) {
      violations.push(refusal(`${teacher.name} n’aurait plus ${pause}.`));
    }
  }
  return violations;
}

/**
 * « R1.10 Anglais (TP, Jean Petit) de 08:00 à 10:00 » : le cours qui empêche un placement. `detail` choisit
 * ce qui suit le type : ses enseignants (on dit déjà quel public est pris) ou son public (on dit
 * déjà quel enseignant ou quelle salle est pris). Une évaluation dit jusqu'où son créneau est
 * réservé pour le tiers temps.
 */
function describeEntry(entry: PlacedEntry, detail: 'teachers' | 'audience'): string {
  const { label } = entry;
  const extra = detail === 'teachers' ? label.teachers.join(', ') : label.audienceName;
  const kind = extra ? `${label.courseType}, ${extra}` : label.courseType;
  const thirdTime =
    entry.end > label.end
      ? `, réservé jusqu’à ${formatMinutes(entry.end)} pour le tiers temps`
      : '';
  return `${label.title} (${kind}) de ${formatMinutes(entry.start)} à ${formatMinutes(label.end)}${thirdTime}`;
}

/**
 * 3 à 5. Étudiants, enseignants et salles déjà pris, cours par cours : l'écran dit lequel gêne,
 * même s'il n'est pas affiché (TP d'un autre sous-groupe). Un cours déjà nommé pour ses
 * étudiants ne l'est pas une deuxième fois pour son enseignant ou sa salle.
 */
function overlapViolations(candidate: Candidate): Violation[] {
  const { context, target, dayEntries, studentEntries } = candidate;
  const named = new Set<PlacedEntry>();
  const violations: Violation[] = [];
  const name = (entry: PlacedEntry, message: string) => {
    if (named.has(entry)) return;
    named.add(entry);
    violations.push(refusal(message));
  };

  // 3. Étudiants déjà en cours (pas de CM en même temps qu'un TD ou un TP, etc.)
  for (const entry of studentEntries.filter((other) => overlaps(target, other))) {
    const who =
      entry.audience.level === 'promotion'
        ? `La promotion ${entry.label.audienceName}`
        : entry.label.audienceName;
    name(entry, `${who} a déjà ${describeEntry(entry, 'teachers')}.`);
  }
  // 4. Enseignants déjà en cours
  for (const teacher of context.teachers) {
    for (const entry of teacherEntries(candidate, teacher.id)) {
      if (overlaps(target, entry)) {
        name(entry, `${teacher.name} a déjà ${describeEntry(entry, 'audience')}.`);
      }
    }
  }
  // 5. Salles déjà occupées
  for (const room of context.rooms) {
    for (const entry of dayEntries) {
      if (entry.roomIds.includes(room.id) && overlaps(target, entry)) {
        name(
          entry,
          `La salle ${room.name} est déjà occupée par ${describeEntry(entry, 'audience')}.`,
        );
      }
    }
  }
  return violations;
}

/** 6. Indisponibilités des enseignants : la seule règle qu'on peut forcer. */
function teacherAvailabilityViolations({ context, weekday, target }: Candidate): Violation[] {
  const rules = strictRules(context.teacherAvailabilities, weekday);
  return context.teachers
    .filter((teacher) =>
      toUnavailableRanges(rules.filter((rule) => rule.teacherId === teacher.id)).some((range) =>
        overlaps(target, range),
      ),
    )
    .map((teacher) => ({
      message: `${teacher.name} est indisponible à ce moment.`,
      forceable: true,
    }));
}

/** 7. Indisponibilités des salles. */
function roomAvailabilityViolations({ context, weekday, target }: Candidate): Violation[] {
  const rules = strictRules(context.roomAvailabilities, weekday);
  return context.rooms
    .filter((room) =>
      toUnavailableRanges(rules.filter((rule) => rule.roomId === room.id)).some((range) =>
        overlaps(target, range),
      ),
    )
    .map((room) => refusal(`La salle ${room.name} est indisponible à ce moment.`));
}

/** Les règles, dans l'ordre où elles expliquent un refus. */
const RULES: Array<(candidate: Candidate) => Violation[]> = [
  holidayViolations,
  openingHoursViolations,
  lunchBreakViolations,
  overlapViolations,
  teacherAvailabilityViolations,
  roomAvailabilityViolations,
];

/**
 * Raisons pour lesquelles le cours ne peut pas commencer à `startMinutes` ce jour-là, une
 * par règle enfreinte. Une liste vide signifie que le créneau est libre.
 *
 * Seule l'indisponibilité d'un enseignant peut être forcée : le responsable a pu s'arranger avec
 * lui. Un chevauchement, une salle indisponible ou une pause déjeuner supprimée restent refusés.
 *
 * L'ordre des règles est fixe : la grille (`reasons`) les donne dans cet ordre.
 */
export function findViolations(
  context: PlacementContext,
  weekday: Weekday,
  startMinutes: number,
): Violation[] {
  const dayEntries = context.weekEntries.filter((entry) => entry.weekday === weekday);
  const candidate: Candidate = {
    context,
    weekday,
    // Une évaluation refuse un placement qui ne laisse pas la place pour le tiers temps.
    target: {
      start: startMinutes,
      end: startMinutes + dureeReservee(context.duration, context),
    },
    dayEntries,
    studentEntries: dayEntries.filter((entry) =>
      hasAudienceConflict(context.audience, entry.audience),
    ),
  };
  return RULES.flatMap((rule) => rule(candidate));
}

/**
 * Pour chaque jour évalué et chaque début possible (par demi-heure), si le cours peut y être
 * placé ; sinon chaque règle enfreinte, et si toutes peuvent être forcées.
 */
export function placementGrid(
  context: PlacementContext,
): Omit<PlacementOptionsResponse, 'duration'> {
  const availability: Record<number, Record<string, boolean>> = {};
  const reasons: Record<number, Record<string, string[]>> = {};
  const forceable: Record<number, Record<string, true>> = {};

  EVALUATED_WEEKDAYS.forEach((weekday, dayIndex) => {
    const dayAvailability: Record<string, boolean> = {};
    const dayReasons: Record<string, string[]> = {};
    const dayForceable: Record<string, true> = {};
    availability[dayIndex] = dayAvailability;
    reasons[dayIndex] = dayReasons;
    forceable[dayIndex] = dayForceable;

    // Derniers débuts proposés : 19:00 en semaine, 12:30 le samedi
    const closingMinutes = closingMinutesOf(weekday);
    for (let start = OPENING_MINUTES; start < closingMinutes; start += SLOT_MINUTES) {
      const time = formatMinutes(start);
      const violations = findViolations(context, weekday, start);
      dayAvailability[time] = violations.length === 0;
      if (violations.length > 0) {
        dayReasons[time] = violations.map((violation) => violation.message);
        if (violations.every((violation) => violation.forceable)) {
          dayForceable[time] = true;
        }
      }
    }
  });

  return { availability, reasons, forceable };
}

/**
 * Vrai si les cours `busy` d'une journée laissent au moins `minutes` libres d'affilée dans la
 * fenêtre `window` (pause déjeuner, #232).
 */
export function keepsLunchBreak(
  busy: MinuteRange[],
  window: MinuteRange,
  minutes: number,
): boolean {
  const inside = busy
    .map((range) => ({
      start: Math.max(range.start, window.start),
      end: Math.min(range.end, window.end),
    }))
    .filter((range) => range.start < range.end)
    .sort((a, b) => a.start - b.start);
  let freeFrom = window.start;
  for (const range of inside) {
    if (range.start - freeFrom >= minutes) {
      return true;
    }
    freeFrom = Math.max(freeFrom, range.end);
  }
  return window.end - freeFrom >= minutes;
}

/** « 1 h », « 1 h 30 », « 30 min ». */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest} min`;
  }
  return rest === 0 ? `${hours} h` : `${hours} h ${rest}`;
}

/** Fin de journée. Le dimanche, l'établissement « ferme dès l'ouverture » : aucun créneau. */
export function closingMinutesOf(weekday: Weekday): number {
  if (!EVALUATED_WEEKDAYS.includes(weekday)) {
    return OPENING_MINUTES;
  }
  return weekday === Weekday.SATURDAY ? SATURDAY_CLOSING_MINUTES : WEEKDAY_CLOSING_MINUTES;
}

/** Heure stockée en `time` : Prisma la rend au 1er janvier 1970 en UTC, d'où les `getUTC…`. */
export function toMinutes(value: Date): number {
  return value.getUTCHours() * 60 + value.getUTCMinutes();
}

export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
