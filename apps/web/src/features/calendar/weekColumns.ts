import { SlotType, type CalendarGroup, type CalendarWeek } from '@/types/models/calendars';
import { sumHours } from '@/features/calendar/hoursFormat';

/** Disposition du calendrier prévisionnel : semaines en lignes (habituelle) ou en colonnes. */
export type CalendarLayout = 'rows' | 'columns';

/** Une ligne de la vue « semaines en colonnes » : une promotion (CM), un groupe (TD) ou un sous-groupe (TP). */
export interface PublicRow {
  key: string;
  type: SlotType;
  id: number;
  label: string;
}

const TYPE_ORDER: SlotType[] = [SlotType.CM, SlotType.TD, SlotType.TP];

const rowKey = (type: SlotType, id: number) => `${type}:${id}`;

const labelOf = (group: CalendarGroup) =>
  group.name ?? group.label ?? group.code ?? `${group.type} ${group.id}`;

function walk(groups: CalendarGroup[] | undefined, visit: (group: CalendarGroup) => void) {
  (groups ?? []).forEach((group) => {
    visit(group);
    walk(group.groups, visit);
  });
}

/**
 * Lignes de la vue en colonnes : les promotions, puis les groupes, puis les sous-groupes, chacun
 * dans l'ordre où le calendrier les donne. Une ligne présente une seule semaine compte.
 */
export function buildPublicRows(weeks: readonly CalendarWeek[]): PublicRow[] {
  const byType = new Map<SlotType, PublicRow[]>(TYPE_ORDER.map((type) => [type, []]));
  const seen = new Set<string>();
  weeks.forEach((week) =>
    walk(week.groups, (group) => {
      const key = rowKey(group.type, group.id);
      const rows = byType.get(group.type);
      if (!rows || seen.has(key)) return;
      seen.add(key);
      rows.push({ key, type: group.type, id: group.id, label: labelOf(group) });
    }),
  );
  return TYPE_ORDER.flatMap((type) => byType.get(type) ?? []);
}

/** La case d'un public dans une semaine, ou `null` si la semaine ne le contient pas. */
export function findGroup(week: CalendarWeek, type: SlotType, id: number): CalendarGroup | null {
  let found: CalendarGroup | null = null;
  walk(week.groups, (group) => {
    if (!found && group.type === type && group.id === id) found = group;
  });
  return found;
}

/** Heures d'un public sur toutes les semaines affichées. */
export function totalHours(weeks: readonly CalendarWeek[], type: SlotType, id: number): number {
  return weeks.reduce((total, week) => total + sumHours(findGroup(week, type, id)?.contents), 0);
}

/** Clé du choix de disposition, gardé dans le navigateur. */
export const LAYOUT_STORAGE_KEY = 'edt_calendrier_disposition';

type LayoutStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Disposition choisie la dernière fois ; les semaines en lignes si rien n'est lisible. */
export function readCalendarLayout(storage: LayoutStorage | undefined): CalendarLayout {
  try {
    return storage?.getItem(LAYOUT_STORAGE_KEY) === 'columns' ? 'columns' : 'rows';
  } catch {
    return 'rows';
  }
}

export function saveCalendarLayout(storage: LayoutStorage | undefined, layout: CalendarLayout) {
  try {
    storage?.setItem(LAYOUT_STORAGE_KEY, layout);
  } catch {
    // Stockage indisponible (navigation privée, données bloquées) : le choix vaut pour la page.
  }
}
