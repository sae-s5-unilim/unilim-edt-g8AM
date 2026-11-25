import { SlotType, type CalendarGroup, type CalendarWeek } from '@/types/models/calendars';
import { findGroup } from '@/features/calendar/weekColumns';

/** Une case où ajouter le créneau répété. */
export interface RepeatTarget {
  weekData: CalendarWeek;
  groupData: CalendarGroup;
}

/**
 * Publics proposés pour répéter un ajout : ceux du même type et de la même promotion que la case
 * (les groupes de TD de la promotion, ou tous ses sous-groupes). Un CM ne vise que sa promotion.
 */
export function repeatSiblings(week: CalendarWeek, group: CalendarGroup): CalendarGroup[] {
  if (group.type === SlotType.CM) return [group];
  const promotion = week.groups.find(
    (candidate) => candidate.type === SlotType.CM && candidate.id === group.promotionId,
  );
  const tdGroups = promotion?.groups ?? [];
  if (group.type === SlotType.TD) return tdGroups.filter((g) => g.type === SlotType.TD);
  return tdGroups.flatMap((g) => (g.groups ?? []).filter((sub) => sub.type === SlotType.TP));
}

/**
 * Cases visées par un ajout répété : pour chaque semaine de `fromWeekId` à `untilWeekId` (dans
 * l'ordre du calendrier, bornes comprises) et chaque public choisi, la case de ce public. Une
 * semaine qui ne contient pas le public est sautée.
 */
export function repeatTargets(
  weeks: readonly CalendarWeek[],
  fromWeekId: number,
  untilWeekId: number,
  type: SlotType,
  groupIds: readonly number[],
): RepeatTarget[] {
  const start = weeks.findIndex((week) => week.id === fromWeekId);
  const end = weeks.findIndex((week) => week.id === untilWeekId);
  if (start === -1 || end < start) return [];
  return weeks.slice(start, end + 1).flatMap((week) =>
    groupIds.flatMap((id) => {
      const groupData = findGroup(week, type, id);
      return groupData ? [{ weekData: week, groupData }] : [];
    }),
  );
}
