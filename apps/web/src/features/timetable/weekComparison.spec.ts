import { describe, expect, it } from 'vitest';
import type { Slot, TimetableEntry, TimetableTeacher } from '@unilim-edt/shared';
import {
  cellLabel,
  compareWeek,
  coursePlanned,
  courseWhere,
  readComparisonPanelPreference,
  saveComparisonPanelPreference,
  type ComparisonPromotion,
} from './weekComparison';

const NM: TimetableTeacher = { id: 7, acronym: 'NM', firstName: 'N', lastName: 'M' };
const LD: TimetableTeacher = { id: 8, acronym: 'LD', firstName: 'L', lastName: 'D' };
const TM: TimetableTeacher = { id: 9, acronym: 'TM', firstName: 'T', lastName: 'M' };

const BUT1: ComparisonPromotion = {
  id: 1,
  name: 'BUT1',
  groups: [
    { id: 1, name: 'G1' },
    { id: 2, name: 'G2' },
  ],
  subgroups: [{ id: 11, name: 'G1A' }],
};

const teaching = {
  id: 14,
  title: 'R1.05 Introduction aux bases de données et SQL',
  apogeeCode: 'X',
};

function slot(id: number, overrides: Partial<Slot> = {}): Slot {
  return {
    id,
    weekId: 4,
    teachingId: teaching.id,
    teaching,
    courseType: 'TD',
    durationMinutes: 120,
    promotionId: null,
    groupId: 1,
    subgroupId: null,
    promotion: null,
    group: { id: 1, name: 'G1' },
    subgroup: null,
    teachers: [NM],
    substituteTeacherId: null,
    isNeutralized: false,
    isEvaluation: false,
    isExtraTimeIncluded: true,
    extraTimeMinutes: null,
    isAutonomous: false,
    isReplaced: false,
    possibleRoomIds: [],
    timetableEntryId: null,
    ...overrides,
  };
}

function entry(
  id: number,
  slotId: number | null,
  overrides: Partial<TimetableEntry> = {},
): TimetableEntry {
  return {
    id,
    weekId: 4,
    slotId,
    teachingId: teaching.id,
    teaching,
    courseType: 'TD',
    promotionId: 1,
    groupId: 1,
    subgroupId: null,
    group: { id: 1, name: 'G1' },
    subgroup: null,
    weekday: 'THURSDAY',
    startTime: '10:00',
    durationMinutes: 120,
    isNeutralized: false,
    isEvaluation: false,
    isExtraTimeIncluded: true,
    extraTimeMinutes: null,
    isAutonomous: false,
    isLocked: false,
    unplacedReason: null,
    isReplaced: false,
    postponement: null,
    rooms: [{ id: 3, name: 'R52' }],
    teachers: [NM],
    ...overrides,
  };
}

/** La case de la seule ressource pour un public (`group:1`, `subgroup:11`…). */
function cell(result: ReturnType<typeof compareWeek>, audience: string) {
  const index = result.audiences.findIndex((a) => a.key === audience);
  return result.rows[0]?.cells[index] ?? null;
}

describe('compareWeek', () => {
  it('range les publics comme le prévisionnel : promotion, groupes, sous-groupes', () => {
    const result = compareWeek([], [], BUT1);
    expect(result.audiences.map((a) => a.name)).toEqual(['BUT1', 'G1', 'G2', 'G1A']);
    expect(result.rows).toEqual([]);
    expect(result.gapCount).toBe(0);
  });

  it('un cours posé comme prévu donne une case conforme', () => {
    const result = compareWeek([slot(1)], [entry(10, 1)], BUT1);
    const c = cell(result, 'group:1');
    expect(c?.state).toBe('ok');
    expect(c?.courses[0]?.status).toBe('placed');
    expect(cellLabel(c!)).toBe('2');
    expect(result.gapCount).toBe(0);
  });

  it('un créneau sans cours manque', () => {
    const result = compareWeek(
      [slot(1), slot(2, { groupId: 2, group: { id: 2, name: 'G2' } })],
      [entry(10, 1)],
      BUT1,
    );
    const c = cell(result, 'group:2');
    expect(c?.state).toBe('missing');
    expect(c?.courses[0]?.status).toBe('absent');
    expect(cellLabel(c!)).toBe('0/2');
    expect(courseWhere(c!.courses[0])).toBe("Absent de l'EDT");
    expect(result.gapCount).toBe(1);
    expect(result.rows[0]).toMatchObject({ plannedMinutes: 240, doneMinutes: 120 });
  });

  it('un cours en attente manque aussi, avec le motif de la génération', () => {
    const waiting = entry(10, 1, {
      weekday: null,
      startTime: null,
      unplacedReason: 'Aucune salle libre',
    });
    const c = cell(compareWeek([slot(1)], [waiting], BUT1), 'group:1');
    expect(c?.state).toBe('missing');
    expect(c?.courses[0]?.status).toBe('waiting');
    expect(courseWhere(c!.courses[0])).toBe('En attente : Aucune salle libre');
  });

  it('un cours reporté compte comme fait', () => {
    const reference = entry(10, 1, {
      weekday: null,
      startTime: null,
      postponement: {
        role: 'REFERENCE',
        entryId: 20,
        weekId: 5,
        weekName: 'S5',
        weekday: null,
        startTime: null,
        durationMinutes: 120,
      },
    });
    const c = cell(compareWeek([slot(1)], [reference], BUT1), 'group:1');
    expect(c?.state).toBe('ok');
    expect(c?.doneMinutes).toBe(120);
    expect(courseWhere(c!.courses[0])).toBe('Reporté en S5 (compte comme fait)');
  });

  it('un cours posé avec une autre durée ou d’autres enseignants est modifié', () => {
    const result = compareWeek(
      [slot(1)],
      [entry(10, 1, { durationMinutes: 90, teachers: [TM] })],
      BUT1,
    );
    const c = cell(result, 'group:1');
    expect(c?.state).toBe('changed');
    expect(cellLabel(c!)).toBe('1,5/2');
    expect(c?.doneMinutes).toBe(90);
    expect(c?.courses[0]?.changes).toEqual([
      "Durée : prévu 2 h, dans l'EDT 1,5 h",
      "Enseignants : prévu NM, dans l'EDT TM",
    ]);
  });

  it('un changement de public ou de nature est un changement', () => {
    const moved = entry(10, 1, { groupId: 2, group: { id: 2, name: 'G2' }, isEvaluation: true });
    const c = cell(compareWeek([slot(1)], [moved], BUT1), 'group:1');
    expect(c?.courses[0]?.changes).toEqual([
      "Public : prévu G1, dans l'EDT G2",
      "Marqué « évaluation » dans l'EDT seulement",
    ]);
    expect(c?.state).toBe('changed');
    expect(cellLabel(c!)).toBe('2');
  });

  it('le remplaçant du créneau fait partie des enseignants attendus', () => {
    const withSubstitute = slot(1, { substituteTeacherId: LD.id });
    const c = cell(
      compareWeek([withSubstitute], [entry(10, 1, { teachers: [NM, LD] })], BUT1),
      'group:1',
    );
    expect(c?.state).toBe('ok');
  });

  it('un cours sans créneau est en plus, et compte dans les heures placées', () => {
    const copy = entry(30, null, {
      subgroupId: 11,
      subgroup: { id: 11, name: 'G1A' },
      courseType: 'TP',
    });
    const result = compareWeek([], [copy], BUT1);
    const c = cell(result, 'subgroup:11');
    expect(c?.state).toBe('extra');
    expect(cellLabel(c!)).toBe('+2');
    expect(coursePlanned(c!.courses[0])).toBe('Pas au prévisionnel (ajout à la main ou copie)');
    expect(result).toMatchObject({ plannedMinutes: 0, doneMinutes: 120, gapCount: 1 });
  });

  it('la copie reçue d’un report dit d’où elle vient', () => {
    const copy = entry(30, null, {
      postponement: {
        role: 'COPY',
        entryId: 10,
        weekId: 3,
        weekName: 'S3',
        weekday: null,
        startTime: null,
        durationMinutes: 120,
      },
    });
    const c = cell(compareWeek([], [copy], BUT1), 'group:1');
    expect(coursePlanned(c!.courses[0])).toBe('Reporté depuis S3, sans créneau prévu ici');
  });

  it('ignore les créneaux neutralisés et leurs cours', () => {
    const result = compareWeek([slot(1, { isNeutralized: true })], [entry(10, 1)], BUT1);
    expect(result.rows).toEqual([]);
  });

  it('ignore les créneaux et les cours des autres promotions', () => {
    const other = slot(1, { groupId: 99, group: { id: 99, name: 'G9' } });
    const result = compareWeek([other], [entry(10, 1, { promotionId: 2 })], BUT1);
    expect(result.rows).toEqual([]);
  });

  it('additionne par public et trie les ressources comme ailleurs', () => {
    const r110 = { id: 20, title: 'R1.10 Anglais', apogeeCode: 'Y' };
    const result = compareWeek(
      [
        slot(1, { teachingId: r110.id, teaching: r110 }),
        slot(2),
        slot(3, {
          groupId: null,
          group: null,
          promotionId: 1,
          promotion: { id: 1, name: 'BUT1' },
          courseType: 'CM',
          durationMinutes: 90,
        }),
      ],
      [
        entry(10, 1, { teachingId: r110.id, teaching: r110 }),
        entry(11, 3, { groupId: null, group: null, courseType: 'CM', durationMinutes: 90 }),
      ],
      BUT1,
    );
    expect(result.rows.map((r) => r.code)).toEqual(['R1.05', 'R1.10']);
    expect(result.totals[0]).toEqual({ plannedMinutes: 90, doneMinutes: 90 });
    expect(result.totals[1]).toEqual({ plannedMinutes: 240, doneMinutes: 120 });
    expect(cellLabel(result.rows[0].cells[0]!)).toBe('1,5');
  });
});

describe('courseWhere', () => {
  it('donne le jour, l’heure et les salles d’un cours posé', () => {
    const c = cell(compareWeek([slot(1)], [entry(10, 1)], BUT1), 'group:1');
    expect(courseWhere(c!.courses[0])).toBe('jeudi 10:00, salle R52');
    expect(coursePlanned(c!.courses[0])).toBe('Prévu 2 h avec NM');
  });
});

describe('choix du panneau gardé dans le navigateur', () => {
  it('relit ce qui a été enregistré', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    };
    expect(readComparisonPanelPreference(storage)).toBe(false);
    saveComparisonPanelPreference(storage, true);
    expect(readComparisonPanelPreference(storage)).toBe(true);
  });

  it('reste fermé si le stockage est indisponible', () => {
    const broken = {
      getItem: () => {
        throw new Error('bloqué');
      },
      setItem: () => {
        throw new Error('bloqué');
      },
    };
    expect(() => saveComparisonPanelPreference(broken, true)).not.toThrow();
    expect(readComparisonPanelPreference(broken)).toBe(false);
    expect(readComparisonPanelPreference(undefined)).toBe(false);
  });
});
