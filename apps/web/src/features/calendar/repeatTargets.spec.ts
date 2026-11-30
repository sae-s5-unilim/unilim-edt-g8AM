import { describe, expect, it } from 'vitest';
import { SlotType, type CalendarGroup, type CalendarWeek } from '@/types/models/calendars';
import { repeatSiblings, repeatSummary, repeatTargets } from './repeatTargets';

const group = (
  type: SlotType,
  id: number,
  name: string,
  groups: CalendarGroup[] = [],
): CalendarGroup => ({ id, name, type, promotionId: 1, groups, contents: [] });

const week = (id: number, withG2 = true): CalendarWeek => ({
  id,
  week: id + 10,
  groups: [
    group(SlotType.CM, 1, 'BUT1', [
      group(SlotType.TD, 10, 'G1', [
        group(SlotType.TP, 100, 'G1A'),
        group(SlotType.TP, 101, 'G1B'),
      ]),
      ...(withG2 ? [group(SlotType.TD, 11, 'G2', [group(SlotType.TP, 102, 'G2A')])] : []),
    ]),
  ],
});

describe('repeatSiblings', () => {
  const w = week(1);
  const promotion = w.groups[0];
  const g1 = promotion.groups?.[0] ?? promotion;
  const g1a = g1.groups?.[0] ?? g1;

  it('propose les groupes de TD de la même promotion', () => {
    expect(repeatSiblings(w, g1).map((g) => g.name)).toEqual(['G1', 'G2']);
  });

  it('propose tous les sous-groupes de la promotion pour un TP', () => {
    expect(repeatSiblings(w, g1a).map((g) => g.name)).toEqual(['G1A', 'G1B', 'G2A']);
  });

  it('ne propose que la promotion pour un CM', () => {
    expect(repeatSiblings(w, promotion)).toEqual([promotion]);
  });
});

describe('repeatTargets', () => {
  const weeks = [week(1), week(2, false), week(3), week(4)];

  it('vise chaque public choisi, de la semaine de départ à la semaine de fin', () => {
    const targets = repeatTargets(weeks, 1, 3, SlotType.TD, [10, 11]);
    expect(targets.map((t) => `${t.weekData.id}:${t.groupData.name}`)).toEqual([
      '1:G1',
      '1:G2',
      '2:G1',
      '3:G1',
      '3:G2',
    ]);
  });

  it('ne vise que la case de départ sans répétition', () => {
    expect(repeatTargets(weeks, 4, 4, SlotType.TD, [10])).toHaveLength(1);
  });

  it('ne vise rien si la semaine de fin précède celle de départ', () => {
    expect(repeatTargets(weeks, 3, 1, SlotType.TD, [10])).toEqual([]);
  });
});

describe('repeatSummary', () => {
  const weeks = [week(1), week(2, false), week(3)];
  const start = { weekId: 1, groupId: 10 };

  it('dit que rien ne sera ajouté sans public', () => {
    expect(repeatSummary([], start)).toBe('Aucun public choisi : rien ne sera ajouté.');
  });

  it('parle de la case choisie quand le seul créneau y va', () => {
    expect(repeatSummary(repeatTargets(weeks, 1, 1, SlotType.TD, [10]), start)).toBe(
      'Un seul créneau, dans la case choisie.',
    );
  });

  it("nomme l'autre public quand celui de départ est décoché", () => {
    expect(repeatSummary(repeatTargets(weeks, 1, 1, SlotType.TD, [11]), start)).toBe(
      'Un seul créneau, pour G2 en S 11.',
    );
  });

  it('compte les publics et les semaines réellement visés', () => {
    expect(repeatSummary(repeatTargets(weeks, 1, 3, SlotType.TD, [10, 11]), start)).toBe(
      '5 créneaux : 2 public(s) × 3 semaine(s).',
    );
  });
});
