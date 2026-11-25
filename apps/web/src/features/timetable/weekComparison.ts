import {
  WEEKDAY_LABELS,
  type CourseType,
  type Slot,
  type TimetableEntry,
} from '@unilim-edt/shared';
import { compareTeachingTitles } from '@/features/teachings/sortTeachings';
import { formatHours, teachingCode } from '@/features/service/serviceRows';

/**
 * Comparaison d'une semaine : ce que le prévisionnel prévoit (les créneaux) et ce que l'emploi du
 * temps contient (les cours), pour une promotion. Un cours de l'EDT est relié à son créneau par
 * `slotId`. Rien ici ne bloque : un écart est un avertissement.
 */

/** Public d'une colonne du damier : la promotion (CM), un groupe (TD) ou un sous-groupe (TP). */
export interface ComparisonAudience {
  key: string;
  kind: 'promotion' | 'group' | 'subgroup';
  id: number;
  name: string;
}

/**
 * Ce qu'est devenu un cours :
 * - `placed` : posé dans la grille comme prévu ;
 * - `changed` : posé, mais durée, public, enseignants ou nature différents ;
 * - `postponed` : reporté vers une autre semaine, compte comme fait ;
 * - `waiting` : en attente, sans jour ni heure ;
 * - `absent` : le créneau n'a pas de cours dans l'EDT ;
 * - `extra` : cours de l'EDT sans créneau prévu (ajout à la main, copie, report reçu).
 */
export type CourseStatus = 'placed' | 'changed' | 'postponed' | 'waiting' | 'absent' | 'extra';

/** État d'une case : `missing` dès qu'un cours prévu manque (absent ou en attente). */
export type CellState = 'ok' | 'missing' | 'changed' | 'extra';

export interface ComparedCourse {
  status: CourseStatus;
  courseType: CourseType;
  slot: Slot | null;
  entry: TimetableEntry | null;
  /** Durée prévue ; 0 pour un cours en plus. */
  plannedMinutes: number;
  /** Durée comptée comme faite : posé, modifié (sa durée réelle), reporté (la durée prévue). */
  doneMinutes: number;
  /** Ce qui diffère du prévu, une phrase par différence. */
  changes: string[];
}

export interface ComparisonCell {
  key: string;
  state: CellState;
  plannedMinutes: number;
  doneMinutes: number;
  courses: ComparedCourse[];
}

export interface ComparisonRow {
  teachingId: number;
  title: string;
  code: string;
  /** Une case par public, dans l'ordre de `audiences` ; `null` : rien de prévu ni dans l'EDT. */
  cells: (ComparisonCell | null)[];
  plannedMinutes: number;
  doneMinutes: number;
}

export interface WeekComparison {
  audiences: ComparisonAudience[];
  rows: ComparisonRow[];
  /** Totaux par public, dans l'ordre de `audiences`. */
  totals: { plannedMinutes: number; doneMinutes: number }[];
  plannedMinutes: number;
  doneMinutes: number;
  /** Nombre de cases qui ne sont pas « comme prévu ». */
  gapCount: number;
}

export interface ComparisonPromotion {
  id: number;
  name: string;
  groups: { id: number; name: string }[];
  subgroups: { id: number; name: string }[];
}

const audienceKey = (kind: ComparisonAudience['kind'], id: number) => `${kind}:${id}`;

function slotAudienceKey(slot: Slot, promotionId: number): string {
  if (slot.subgroupId !== null) return audienceKey('subgroup', slot.subgroupId);
  if (slot.groupId !== null) return audienceKey('group', slot.groupId);
  return audienceKey('promotion', slot.promotionId ?? promotionId);
}

function entryAudienceKey(entry: TimetableEntry): string {
  if (entry.subgroupId !== null) return audienceKey('subgroup', entry.subgroupId);
  if (entry.groupId !== null) return audienceKey('group', entry.groupId);
  return audienceKey('promotion', entry.promotionId);
}

const durationLabel = (minutes: number) => `${formatHours(minutes / 60)} h`;

/** Enseignants attendus d'un créneau : les siens et le remplaçant, comme l'API les renvoie. */
function plannedTeacherIds(slot: Slot): number[] {
  const ids = slot.teachers.map((t) => t.id);
  if (slot.substituteTeacherId !== null && !ids.includes(slot.substituteTeacherId)) {
    ids.push(slot.substituteTeacherId);
  }
  return ids.sort((a, b) => a - b);
}

const NATURES: {
  field: 'isEvaluation' | 'isAutonomous' | 'isNeutralized' | 'isReplaced';
  label: string;
}[] = [
  { field: 'isEvaluation', label: 'évaluation' },
  { field: 'isAutonomous', label: 'autonomie' },
  { field: 'isNeutralized', label: 'neutralisé' },
  { field: 'isReplaced', label: 'remplacé' },
];

/** Différences entre un créneau et son cours posé, une phrase par différence. */
export function courseChanges(
  slot: Slot,
  entry: TimetableEntry,
  audienceNames: Map<string, string>,
): string[] {
  const changes: string[] = [];
  if (slot.durationMinutes !== entry.durationMinutes) {
    changes.push(
      `Durée : prévu ${durationLabel(slot.durationMinutes)}, dans l'EDT ${durationLabel(entry.durationMinutes)}`,
    );
  }
  const planned = slotAudienceKey(slot, entry.promotionId);
  const actual = entryAudienceKey(entry);
  if (planned !== actual) {
    changes.push(
      `Public : prévu ${audienceNames.get(planned) ?? '?'}, dans l'EDT ${audienceNames.get(actual) ?? '?'}`,
    );
  }
  const plannedIds = plannedTeacherIds(slot);
  const actualIds = entry.teachers.map((t) => t.id).sort((a, b) => a - b);
  if (plannedIds.join(',') !== actualIds.join(',')) {
    const acronyms = (teachers: { acronym: string }[]) =>
      teachers.map((t) => t.acronym).join(', ') || 'aucun';
    changes.push(
      `Enseignants : prévu ${acronyms(slot.teachers)}, dans l'EDT ${acronyms(entry.teachers)}`,
    );
  }
  for (const { field, label } of NATURES) {
    if (slot[field] !== entry[field]) {
      changes.push(
        entry[field]
          ? `Marqué « ${label} » dans l'EDT seulement`
          : `Prévu « ${label} », pas dans l'EDT`,
      );
    }
  }
  return changes;
}

function cellState(courses: ComparedCourse[]): CellState {
  if (courses.some((c) => c.status === 'absent' || c.status === 'waiting')) return 'missing';
  if (courses.some((c) => c.status === 'changed')) return 'changed';
  if (courses.some((c) => c.status === 'extra')) return 'extra';
  return 'ok';
}

/**
 * Compare les créneaux d'une semaine (`GET /weeks/:weekId/slots`, toutes promotions) et les cours
 * de la promotion (`GET /timetable-entries?weekId=&promotionId=`). Un créneau neutralisé n'est pas
 * compté, ni son cours, comme dans la vérification avant génération.
 */
export function compareWeek(
  slots: Slot[],
  entries: TimetableEntry[],
  promotion: ComparisonPromotion,
): WeekComparison {
  const audiences: ComparisonAudience[] = [
    {
      key: audienceKey('promotion', promotion.id),
      kind: 'promotion',
      id: promotion.id,
      name: promotion.name,
    },
    ...promotion.groups.map((g) => ({
      key: audienceKey('group', g.id),
      kind: 'group' as const,
      id: g.id,
      name: g.name,
    })),
    ...promotion.subgroups.map((s) => ({
      key: audienceKey('subgroup', s.id),
      kind: 'subgroup' as const,
      id: s.id,
      name: s.name,
    })),
  ];
  const names = new Map(audiences.map((a) => [a.key, a.name]));
  const groupIds = new Set(promotion.groups.map((g) => g.id));
  const subgroupIds = new Set(promotion.subgroups.map((s) => s.id));

  const comparedSlotIds = new Set<number>();
  const neutralizedSlotIds = new Set(slots.filter((s) => s.isNeutralized).map((s) => s.id));
  const promotionEntries = entries.filter((e) => e.promotionId === promotion.id);
  const entryBySlot = new Map<number, TimetableEntry>();
  for (const entry of promotionEntries) {
    if (entry.slotId !== null) entryBySlot.set(entry.slotId, entry);
  }

  const byCell = new Map<string, ComparedCourse[]>();
  const teachings = new Map<number, string>();
  const add = (teachingId: number, title: string, audience: string, course: ComparedCourse) => {
    teachings.set(teachingId, title);
    const key = `${teachingId}|${audience}`;
    byCell.set(key, [...(byCell.get(key) ?? []), course]);
  };

  const promotionSlots = slots.filter(
    (s) =>
      !s.isNeutralized &&
      (s.promotionId === promotion.id ||
        (s.groupId !== null && groupIds.has(s.groupId)) ||
        (s.subgroupId !== null && subgroupIds.has(s.subgroupId))),
  );
  for (const slot of promotionSlots) {
    comparedSlotIds.add(slot.id);
    const entry = entryBySlot.get(slot.id) ?? null;
    const base = { courseType: slot.courseType, slot, entry, plannedMinutes: slot.durationMinutes };
    let course: ComparedCourse;
    if (entry === null) {
      course = { ...base, status: 'absent', doneMinutes: 0, changes: [] };
    } else if (entry.postponement?.role === 'REFERENCE') {
      course = { ...base, status: 'postponed', doneMinutes: slot.durationMinutes, changes: [] };
    } else if (entry.weekday === null || entry.startTime === null) {
      course = { ...base, status: 'waiting', doneMinutes: 0, changes: [] };
    } else {
      const changes = courseChanges(slot, entry, names);
      course = {
        ...base,
        status: changes.length > 0 ? 'changed' : 'placed',
        doneMinutes: entry.durationMinutes,
        changes,
      };
    }
    add(slot.teachingId, slot.teaching.title, slotAudienceKey(slot, promotion.id), course);
  }

  for (const entry of promotionEntries) {
    if (entry.slotId !== null && comparedSlotIds.has(entry.slotId)) continue;
    if (entry.slotId !== null && neutralizedSlotIds.has(entry.slotId)) continue;
    const placed = entry.weekday !== null && entry.startTime !== null;
    add(entry.teachingId, entry.teaching.title, entryAudienceKey(entry), {
      status: 'extra',
      courseType: entry.courseType,
      slot: null,
      entry,
      plannedMinutes: 0,
      doneMinutes: placed ? entry.durationMinutes : 0,
      changes: [],
    });
  }

  const sum = (courses: ComparedCourse[], field: 'plannedMinutes' | 'doneMinutes') =>
    courses.reduce((total, c) => total + c[field], 0);

  const rows: ComparisonRow[] = [...teachings.entries()]
    .sort(([, a], [, b]) => compareTeachingTitles(a, b))
    .map(([teachingId, title]) => {
      const cells = audiences.map((audience): ComparisonCell | null => {
        const key = `${teachingId}|${audience.key}`;
        const courses = byCell.get(key);
        if (!courses) return null;
        return {
          key,
          state: cellState(courses),
          plannedMinutes: sum(courses, 'plannedMinutes'),
          doneMinutes: sum(courses, 'doneMinutes'),
          courses,
        };
      });
      const all = cells.flatMap((c) => c?.courses ?? []);
      return {
        teachingId,
        title,
        code: teachingCode(title),
        cells,
        plannedMinutes: sum(all, 'plannedMinutes'),
        doneMinutes: sum(all, 'doneMinutes'),
      };
    });

  const totals = audiences.map((_, index) => {
    const courses = rows.flatMap((row) => row.cells[index]?.courses ?? []);
    return {
      plannedMinutes: sum(courses, 'plannedMinutes'),
      doneMinutes: sum(courses, 'doneMinutes'),
    };
  });

  return {
    audiences,
    rows,
    totals,
    plannedMinutes: rows.reduce((total, r) => total + r.plannedMinutes, 0),
    doneMinutes: rows.reduce((total, r) => total + r.doneMinutes, 0),
    gapCount: rows.reduce(
      (total, r) => total + r.cells.filter((c) => c && c.state !== 'ok').length,
      0,
    ),
  };
}

/**
 * Texte d'une case, en heures : « 2 » comme prévu, « 0/2 » s'il manque des heures, « +2 » pour un
 * cours en plus. Une case modifiée garde ses heures (« 1,5/2 » si la durée a changé) : c'est son
 * cadre qui la signale.
 */
export function cellLabel(cell: ComparisonCell): string {
  const hours = (minutes: number) => formatHours(minutes / 60);
  if (cell.state === 'missing') return `${hours(cell.doneMinutes)}/${hours(cell.plannedMinutes)}`;
  if (cell.state === 'changed' && cell.doneMinutes !== cell.plannedMinutes) {
    return `${hours(cell.doneMinutes)}/${hours(cell.plannedMinutes)}`;
  }
  if (cell.state === 'extra') {
    const extra = cell.courses.filter((c) => c.status === 'extra');
    return `+${hours(extra.reduce((total, c) => total + (c.entry?.durationMinutes ?? 0), 0))}`;
  }
  return hours(cell.plannedMinutes);
}

export const CELL_STATE_LABELS: Record<CellState, string> = {
  ok: 'comme prévu',
  missing: 'il manque des heures',
  changed: 'cours modifié',
  extra: 'cours en plus',
};

/** Où est le cours dans l'EDT : « jeudi 10:00, salle R52 », ou pourquoi il n'y est pas. */
export function courseWhere(course: ComparedCourse): string {
  const entry = course.entry;
  if (course.status === 'absent' || entry === null) return "Absent de l'EDT";
  if (course.status === 'postponed') {
    return `Reporté en ${entry.postponement?.weekName ?? 'une autre semaine'} (compte comme fait)`;
  }
  if (entry.weekday === null || entry.startTime === null) {
    return entry.unplacedReason ? `En attente : ${entry.unplacedReason}` : 'En attente';
  }
  const rooms = entry.rooms.map((r) => r.name).join(', ');
  const day = WEEKDAY_LABELS[entry.weekday].toLowerCase();
  return `${day} ${entry.startTime}${rooms ? `, salle ${rooms}` : ''}`;
}

/** Ce qui était prévu : « Prévu 2 h avec NM », ou l'origine d'un cours en plus. */
export function coursePlanned(course: ComparedCourse): string {
  if (course.slot === null) {
    const postponement = course.entry?.postponement;
    if (postponement?.role === 'COPY')
      return `Reporté depuis ${postponement.weekName}, sans créneau prévu ici`;
    return 'Pas au prévisionnel (ajout à la main ou copie)';
  }
  const teachers = course.slot.teachers.map((t) => t.acronym).join(', ');
  return `Prévu ${durationLabel(course.slot.durationMinutes)}${teachers ? ` avec ${teachers}` : ''}`;
}

const PANEL_STORAGE_KEY = 'edt_timetable_comparison';

/** Les deux méthodes de `Storage` dont on a besoin, pour pouvoir les remplacer dans les tests. */
export type PanelStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Le panneau « Prévu / EDT » était-il ouvert ? Stockage indisponible : fermé. */
export function readComparisonPanelPreference(storage: PanelStorage | undefined): boolean {
  try {
    return storage?.getItem(PANEL_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveComparisonPanelPreference(
  storage: PanelStorage | undefined,
  open: boolean,
): void {
  try {
    storage?.setItem(PANEL_STORAGE_KEY, String(open));
  } catch {
    // Le choix ne sera simplement pas retenu.
  }
}
