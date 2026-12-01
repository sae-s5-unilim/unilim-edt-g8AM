import { describe, expect, it } from 'vitest';
import type { Availability, Teaching as ApiTeaching, TimetableEntry } from '@unilim-edt/shared';
import { SlotType } from '@/types/models/calendars';
import {
  fromLegacyAvailability,
  fromLegacyTeaching,
  groupAvailabilitiesToLegacy,
  toLegacyEdtEvent,
  toLegacyTeaching,
  toSlotType,
} from './adapters';

describe('adapters - availabilities', () => {
  it('regroupe les lignes d’une même série récurrente en une seule disponibilité pour l’affichage', () => {
    const rows: Availability[] = [
      {
        id: 101,
        weekId: 1,
        recurrent: true,
        seriesId: 'serie-uuid-1',
        kind: 'UNAVAILABLE',
        nature: 'STRICT',
        weekday: 'TUESDAY',
        startTime: '17:30',
        endTime: '19:30',
        reason: 'Travaux',
      },
      {
        id: 102,
        weekId: 2,
        recurrent: true,
        seriesId: 'serie-uuid-1',
        kind: 'UNAVAILABLE',
        nature: 'STRICT',
        weekday: 'TUESDAY',
        startTime: '17:30',
        endTime: '19:30',
      },
      {
        id: 103,
        weekId: 3,
        recurrent: true,
        seriesId: 'serie-uuid-1',
        kind: 'UNAVAILABLE',
        nature: 'STRICT',
        weekday: 'TUESDAY',
        startTime: '17:30',
        endTime: '19:30',
      },
    ];

    const grouped = groupAvailabilitiesToLegacy(rows);
    expect(grouped).toHaveLength(1);
    expect(grouped[0]).toEqual({
      id: 101,
      week_id: null,
      week_ids: [1, 2, 3],
      day_id_enum: '1', // Mardi
      available_from: '17:30',
      available_to: '19:30',
      is_recurring: true,
      kind: 'UNAVAILABLE',
      series_id: 'serie-uuid-1',
      nature: 'STRICT',
      reason: 'Travaux',
    });
  });

  it('préserve les disponibilités exceptionnelles par semaine', () => {
    const rows: Availability[] = [
      {
        id: 201,
        weekId: 4,
        recurrent: false,
        seriesId: null,
        kind: 'UNAVAILABLE',
        nature: 'STRICT',
        weekday: 'THURSDAY',
        startTime: '08:00',
        endTime: '12:00',
      },
    ];

    const grouped = groupAvailabilitiesToLegacy(rows);
    expect(grouped).toHaveLength(1);
    expect(grouped[0]).toEqual({
      id: 201,
      week_id: 4,
      day_id_enum: '3', // Jeudi
      available_from: '08:00',
      available_to: '12:00',
      is_recurring: false,
      kind: 'UNAVAILABLE',
      series_id: null,
      nature: 'STRICT',
      reason: null,
    });
  });

  it('gère un mélange de règles récurrentes et d’exceptions ponctuelles', () => {
    const rows: Availability[] = [
      {
        id: 1,
        weekId: 1,
        recurrent: true,
        seriesId: 's1',
        kind: 'UNAVAILABLE',
        nature: 'STRICT',
        weekday: 'MONDAY',
        startTime: '08:00',
        endTime: '10:00',
      },
      {
        id: 2,
        weekId: 2,
        recurrent: true,
        seriesId: 's1',
        kind: 'UNAVAILABLE',
        nature: 'STRICT',
        weekday: 'MONDAY',
        startTime: '08:00',
        endTime: '10:00',
      },
      {
        id: 3,
        weekId: 1,
        recurrent: false,
        seriesId: null,
        kind: 'UNAVAILABLE',
        nature: 'STRICT',
        weekday: 'FRIDAY',
        startTime: '14:00',
        endTime: '18:00',
      },
    ];

    const grouped = groupAvailabilitiesToLegacy(rows);
    expect(grouped).toHaveLength(2);
    expect(grouped.find((g) => g.is_recurring)?.series_id).toBe('s1');
    expect(grouped.find((g) => !g.is_recurring)?.week_id).toBe(1);
  });

  it('fromLegacyAvailability transmet recurrent et seriesId au format attendu par l’API', () => {
    const payload = fromLegacyAvailability({
      day_id_enum: '0',
      available_from: '08:00:00',
      available_to: '10:00:00',
      is_recurring: true,
      series_id: 's-abc',
      week_id: null,
    });

    expect(payload).toEqual({
      weekId: null,
      recurrent: true,
      seriesId: 's-abc',
      kind: 'UNAVAILABLE',
      nature: 'STRICT',
      weekday: 'MONDAY',
      startTime: '08:00',
      endTime: '10:00',
      reason: null,
    });

    // Un motif est envoyé sans ses espaces ; vide, il vaut « sans motif »
    expect(
      fromLegacyAvailability({
        day_id_enum: '0',
        available_from: '08:00',
        available_to: '10:00',
        week_id: null,
        reason: '  Réunion  ',
      }).reason,
    ).toBe('Réunion');
    expect(
      fromLegacyAvailability({
        day_id_enum: '0',
        available_from: '08:00',
        available_to: '10:00',
        week_id: null,
        reason: '   ',
      }).reason,
    ).toBeNull();

    // Même si is_recurring est omis ou false, week_id === null reste récurrent
    const fallbackRecurring = fromLegacyAvailability({
      day_id_enum: '0',
      available_from: '17:30',
      available_to: '19:30',
      is_recurring: false,
      week_id: null,
      kind: 'AVAILABLE',
    });
    expect(fallbackRecurring.recurrent).toBe(true);
    expect(fallbackRecurring.weekId).toBeNull();
  });

  it('toLegacyEdtEvent préserve la promotion dans l’événement legacy pour l’affichage multi-promos', () => {
    const entry = {
      id: 1,
      weekId: 10,
      slotId: null,
      teachingId: 5,
      teaching: { id: 5, title: 'Maths', apogeeCode: 'MTH1' },
      courseType: 'TD' as const,
      promotionId: 2,
      promotion: { id: 2, name: 'BUT1' },
      groupId: 3,
      subgroupId: null,
      group: { id: 3, name: 'G1' },
      subgroup: null,
      weekday: 'MONDAY' as const,
      startTime: '08:00' as const,
      durationMinutes: 90,
      isNeutralized: false,
      isEvaluation: true,
      isExtraTimeIncluded: false,
      extraTimeMinutes: 20,
      isAutonomous: false,
      isReplaced: false,
      isLocked: false,
      unplacedReason: null,
      postponement: null,
      rooms: [],
      teachers: [],
    };

    const legacy = toLegacyEdtEvent(entry);
    expect(legacy.promotion).toEqual({ id: 2, name: 'BUT1' });
    expect(legacy).toMatchObject({
      is_evaluation: true,
      is_extra_time_included: false,
      extra_time_minutes: 20,
    });
    expect(legacy.group).toEqual({ id: 3, name: 'G1' });
  });
});

describe('adapters - cours de l’emploi du temps', () => {
  const entry: TimetableEntry = {
    id: 7,
    weekId: 1,
    slotId: 3,
    teachingId: 2,
    teaching: { id: 2, title: 'Réseaux', apogeeCode: 'R101' },
    courseType: 'TD',
    promotionId: 1,
    groupId: 4,
    subgroupId: null,
    group: { id: 4, name: 'G1' },
    subgroup: null,
    weekday: null,
    startTime: null,
    durationMinutes: 90,
    isNeutralized: false,
    isEvaluation: false,
    isExtraTimeIncluded: true,
    extraTimeMinutes: null,
    isAutonomous: false,
    isLocked: false,
    unplacedReason: 'Aucune salle assez grande.',
    postponement: null,
    isReplaced: false,
    rooms: [],
    teachers: [],
  };

  it('transmet le verrou et le motif de refus de la génération', () => {
    const event = toLegacyEdtEvent({ ...entry, isLocked: true });
    expect(event.is_locked).toBe(true);
    expect(event.unplaced_reason).toBe('Aucune salle assez grande.');
  });

  it('transmet le créneau prévisionnel d’origine, vide pour un cours ajouté à la main', () => {
    expect(toLegacyEdtEvent(entry).slot_id).toBe(3);
    expect(toLegacyEdtEvent({ ...entry, slotId: null }).slot_id).toBeNull();
  });

  it('transmet le report d’un cours', () => {
    const postponement = {
      role: 'COPY' as const,
      entryId: 4,
      weekId: 9,
      weekName: 'S09',
      weekday: null,
      startTime: null,
      durationMinutes: 60,
    };
    expect(toLegacyEdtEvent({ ...entry, postponement }).postponement).toEqual(postponement);
  });
});

describe('adapters - type de cours du calendrier', () => {
  it('garde le type du cours, SAÉ comprise', () => {
    expect(toSlotType('CM')).toBe(SlotType.CM);
    expect(toSlotType('TP')).toBe(SlotType.TP);
    expect(toSlotType('SAE')).toBe(SlotType.SAE);
  });

  it('prend CM quand le type est absent ou inconnu', () => {
    expect(toSlotType(undefined)).toBe(SlotType.CM);
    expect(toSlotType('Autre')).toBe(SlotType.CM);
  });
});

describe('adapters - enseignements', () => {
  const apiTeaching: ApiTeaching = {
    id: 7,
    yearId: 1,
    periodId: null,
    promotionId: 3,
    apogeeCode: 'EE1A',
    title: 'EE1A',
    cm: { initial: 0, continued: null },
    td: { initial: 2, continued: null },
    tp: { initial: 0, continued: null },
    cmRequiresComputers: false,
    tdRequiresComputers: false,
    tpRequiresComputers: true,
    allowsAutonomy: false,
  };

  it("garde la promotion d'un enseignement sur toute l'année", () => {
    const teaching = toLegacyTeaching(apiTeaching);
    expect(teaching.promotion_id).toBe(3);
    expect(teaching.period).toBeUndefined();
  });

  it("n'envoie pas de période avec une promotion", () => {
    const teaching = toLegacyTeaching(apiTeaching);
    expect(fromLegacyTeaching({ ...teaching, semester: 1 })).toMatchObject({
      periodId: null,
      promotionId: 3,
    });
  });

  it('envoie la période et aucune promotion pour un enseignement semestriel', () => {
    const teaching = toLegacyTeaching({ ...apiTeaching, periodId: 1, promotionId: null });
    expect(fromLegacyTeaching(teaching)).toMatchObject({ periodId: 1, promotionId: null });
  });
});
