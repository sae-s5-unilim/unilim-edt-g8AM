import { describe, expect, it } from 'vitest';
import { SlotType, type CalendarGroup, type CalendarWeek } from '@/types/models/calendars';
import {
  LAYOUT_STORAGE_KEY,
  buildPublicRows,
  findGroup,
  readCalendarLayout,
  saveCalendarLayout,
  totalHours,
} from './weekColumns';

const slot = (hours: number) => ({
  hours,
  teachers: [],
  teacherCodes: [],
  type: SlotType.TP,
  isNeutralized: false,
});

const group = (
  type: SlotType,
  id: number,
  name: string,
  groups: CalendarGroup[] = [],
  hours: number[] = [],
): CalendarGroup => ({
  id,
  name,
  type,
  promotionId: 1,
  groups,
  contents: hours.map(slot),
});

const week = (id: number, tpHours: number[]): CalendarWeek => ({
  id,
  week: id,
  groups: [
    group(SlotType.CM, 1, 'BUT1', [
      group(SlotType.TD, 10, 'G1', [
        group(SlotType.TP, 100, 'G1A', [], tpHours),
        group(SlotType.TP, 101, 'G1B'),
      ]),
      group(SlotType.TD, 11, 'G2', [group(SlotType.TP, 102, 'G2A')]),
    ]),
  ],
});

describe('buildPublicRows', () => {
  it('range les promotions, puis les groupes, puis les sous-groupes', () => {
    const rows = buildPublicRows([week(1, []), week(2, [])]);
    expect(rows.map((row) => row.label)).toEqual(['BUT1', 'G1', 'G2', 'G1A', 'G1B', 'G2A']);
    expect(rows.map((row) => row.type)).toEqual([
      SlotType.CM,
      SlotType.TD,
      SlotType.TD,
      SlotType.TP,
      SlotType.TP,
      SlotType.TP,
    ]);
  });
});

describe('findGroup et totalHours', () => {
  it("trouve la case d'un public dans une semaine", () => {
    expect(findGroup(week(1, []), SlotType.TP, 102)?.name).toBe('G2A');
    expect(findGroup(week(1, []), SlotType.TD, 999)).toBeNull();
  });

  it("additionne les heures d'un public sur toutes les semaines", () => {
    expect(totalHours([week(1, [2, 2]), week(2, [1.5])], SlotType.TP, 100)).toBe(5.5);
  });
});

describe('disposition gardée dans le navigateur', () => {
  it('lit les semaines en lignes par défaut', () => {
    expect(readCalendarLayout(undefined)).toBe('rows');
  });

  it('relit le choix enregistré', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    };
    saveCalendarLayout(storage, 'columns');
    expect(store.get(LAYOUT_STORAGE_KEY)).toBe('columns');
    expect(readCalendarLayout(storage)).toBe('columns');
  });

  it('ne casse pas quand le stockage refuse', () => {
    const storage = {
      getItem: () => {
        throw new Error('bloqué');
      },
      setItem: () => {
        throw new Error('bloqué');
      },
    };
    expect(readCalendarLayout(storage)).toBe('rows');
    expect(() => saveCalendarLayout(storage, 'columns')).not.toThrow();
  });
});
