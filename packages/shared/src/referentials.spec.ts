import { describe, expect, it } from 'vitest';
import {
  checkAvailabilityConflict,
  createUserSchema,
  findAvailabilityConflict,
  syncHolidaysSchema,
  updateHolidaySchema,
  updateUserSchema,
  updateYearSchema,
  validateAvailabilitiesList,
  type AvailabilityConflictCheckItem,
} from './referentials.js';

describe('Vérification des conflits de disponibilités', () => {
  it('ne détecte pas de conflit pour des jours différents', () => {
    const a: AvailabilityConflictCheckItem = {
      weekday: 'MONDAY',
      weekId: 1,
      startTime: '08:00',
      endTime: '12:00',
      kind: 'AVAILABLE',
    };
    const b: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: 1,
      startTime: '08:00',
      endTime: '12:00',
      kind: 'UNAVAILABLE',
    };

    expect(checkAvailabilityConflict(a, b)).toBeNull();
  });

  it('ne détecte pas de conflit pour des semaines différentes', () => {
    const a: AvailabilityConflictCheckItem = {
      weekday: 'MONDAY',
      weekId: 1,
      startTime: '08:00',
      endTime: '12:00',
      kind: 'AVAILABLE',
    };
    const b: AvailabilityConflictCheckItem = {
      weekday: 'MONDAY',
      weekId: 2,
      startTime: '08:00',
      endTime: '12:00',
      kind: 'UNAVAILABLE',
    };

    expect(checkAvailabilityConflict(a, b)).toBeNull();
  });

  it('ne détecte pas de conflit pour des créneaux contigus le même jour', () => {
    const a: AvailabilityConflictCheckItem = {
      weekday: 'MONDAY',
      weekId: null,
      startTime: '08:00',
      endTime: '12:00',
      kind: 'AVAILABLE',
    };
    const b: AvailabilityConflictCheckItem = {
      weekday: 'MONDAY',
      weekId: null,
      startTime: '12:00',
      endTime: '14:00',
      kind: 'UNAVAILABLE',
    };

    expect(checkAvailabilityConflict(a, b)).toBeNull();
  });

  it('ne détecte pas de conflit entre une règle récurrente et une règle exceptionnelle (priorité à l’exceptionnel)', () => {
    const recurring: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: null,
      recurrent: true,
      startTime: '17:30',
      endTime: '19:30',
      kind: 'AVAILABLE',
    };
    const exceptionalUnavail: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: 1,
      recurrent: false,
      startTime: '17:30',
      endTime: '19:30',
      kind: 'UNAVAILABLE',
    };
    const exceptionalAvail: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: 1,
      recurrent: false,
      startTime: '15:30',
      endTime: '17:30',
      kind: 'AVAILABLE',
    };

    expect(checkAvailabilityConflict(exceptionalUnavail, recurring)).toBeNull();
    expect(checkAvailabilityConflict(exceptionalAvail, recurring)).toBeNull();
    expect(checkAvailabilityConflict(exceptionalAvail, exceptionalUnavail)).toBeNull();

    // Cas où weekId est null et recurrent est false (ex. règle issue d'un formulaire legacy)
    const recurringWithFalseFlag: AvailabilityConflictCheckItem = {
      ...recurring,
      recurrent: false,
      weekId: null,
    };
    expect(checkAvailabilityConflict(exceptionalUnavail, recurringWithFalseFlag)).toBeNull();
  });

  it('ne détecte pas de conflit entre une règle récurrente matérialisée en base et une règle exceptionnelle', () => {
    const materializedRecurring: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: 1,
      recurrent: true,
      startTime: '08:00',
      endTime: '18:00',
      kind: 'UNAVAILABLE',
    };
    const specific: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: 1,
      recurrent: false,
      startTime: '08:00',
      endTime: '18:00',
      kind: 'AVAILABLE',
    };

    expect(checkAvailabilityConflict(specific, materializedRecurring)).toBeNull();
  });

  it('détecte un conflit entre deux règles récurrentes de type opposé', () => {
    const recurringUnavail: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: 1,
      recurrent: true,
      startTime: '08:00',
      endTime: '18:00',
      kind: 'UNAVAILABLE',
    };
    const recurringAvail: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: 1,
      recurrent: true,
      startTime: '08:00',
      endTime: '18:00',
      kind: 'AVAILABLE',
    };

    const conflict = checkAvailabilityConflict(recurringAvail, recurringUnavail);
    expect(conflict).not.toBeNull();
    expect(conflict?.reason).toContain('Conflit de disponibilité');
    expect(conflict?.reason).toContain('indisponible');
    expect(conflict?.reason).toContain('mardi');
    expect(conflict?.reason).toContain('toutes les semaines');
  });

  it('ne détecte pas de conflit entre deux règles récurrentes portant sur des semaines différentes', () => {
    const recurringWeek1: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: 1,
      recurrent: true,
      startTime: '08:00',
      endTime: '18:00',
      kind: 'UNAVAILABLE',
    };
    const recurringWeek2: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: 2,
      recurrent: true,
      startTime: '08:00',
      endTime: '18:00',
      kind: 'UNAVAILABLE',
    };

    expect(checkAvailabilityConflict(recurringWeek1, recurringWeek2)).toBeNull();

    const recurringWeeks12: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: null,
      weekIds: [1, 2],
      recurrent: true,
      startTime: '08:00',
      endTime: '18:00',
      kind: 'UNAVAILABLE',
    };
    const recurringWeeks34: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: null,
      weekIds: [3, 4],
      recurrent: true,
      startTime: '08:00',
      endTime: '18:00',
      kind: 'UNAVAILABLE',
    };

    expect(checkAvailabilityConflict(recurringWeeks12, recurringWeeks34)).toBeNull();
  });

  it('détecte un conflit sur la même semaine pour deux règles de type opposé qui se chevauchent', () => {
    const a: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: 1,
      startTime: '08:00',
      endTime: '18:00',
      kind: 'AVAILABLE',
    };
    const b: AvailabilityConflictCheckItem = {
      weekday: 'TUESDAY',
      weekId: 1,
      startTime: '10:00',
      endTime: '12:00',
      kind: 'UNAVAILABLE',
    };

    const conflict = checkAvailabilityConflict(a, b);
    expect(conflict).not.toBeNull();
    expect(conflict?.reason).toContain('Conflit de disponibilité');
  });

  it('détecte un conflit de chevauchement entre deux règles de même type', () => {
    const a: AvailabilityConflictCheckItem = {
      weekday: 'THURSDAY',
      weekId: 3,
      startTime: '08:00',
      endTime: '12:00',
      kind: 'UNAVAILABLE',
    };
    const b: AvailabilityConflictCheckItem = {
      weekday: 'THURSDAY',
      weekId: 3,
      startTime: '10:00',
      endTime: '14:00',
      kind: 'UNAVAILABLE',
    };

    const conflict = checkAvailabilityConflict(a, b);
    expect(conflict).not.toBeNull();
    expect(conflict?.reason).toContain('Conflit de plage horaire');
  });

  it('ne détecte pas de conflit avec soi-même (même id ou même référence)', () => {
    const a: AvailabilityConflictCheckItem = {
      id: 12,
      weekday: 'FRIDAY',
      weekId: null,
      startTime: '08:00',
      endTime: '12:00',
      kind: 'AVAILABLE',
    };
    const sameId: AvailabilityConflictCheckItem = {
      id: 12,
      weekday: 'FRIDAY',
      weekId: null,
      startTime: '08:00',
      endTime: '12:00',
      kind: 'AVAILABLE',
    };

    expect(checkAvailabilityConflict(a, a)).toBeNull();
    expect(checkAvailabilityConflict(a, sameId)).toBeNull();
  });

  it('findAvailabilityConflict trouve le premier conflit dans une liste', () => {
    const target: AvailabilityConflictCheckItem = {
      weekday: 'MONDAY',
      weekId: 1,
      startTime: '10:00',
      endTime: '12:00',
      kind: 'AVAILABLE',
    };
    const list: AvailabilityConflictCheckItem[] = [
      {
        weekday: 'MONDAY',
        weekId: 2,
        startTime: '10:00',
        endTime: '12:00',
        kind: 'UNAVAILABLE',
      },
      {
        weekday: 'MONDAY',
        weekId: 1,
        startTime: '08:00',
        endTime: '18:00',
        kind: 'UNAVAILABLE',
      },
    ];

    const result = findAvailabilityConflict(target, list);
    expect(result).not.toBeNull();
    expect(result?.conflictingItem).toBe(list[1]);
  });

  it('validateAvailabilitiesList détecte un conflit interne dans une liste', () => {
    const list: AvailabilityConflictCheckItem[] = [
      {
        weekday: 'MONDAY',
        weekId: 1,
        startTime: '08:00',
        endTime: '12:00',
        kind: 'AVAILABLE',
      },
      {
        weekday: 'MONDAY',
        weekId: 1,
        startTime: '10:00',
        endTime: '14:00',
        kind: 'UNAVAILABLE',
      },
    ];

    expect(validateAvailabilitiesList(list)).not.toBeNull();
  });

  it('validateAvailabilitiesList renvoie null pour une liste valide', () => {
    const list: AvailabilityConflictCheckItem[] = [
      {
        weekday: 'MONDAY',
        weekId: null,
        startTime: '08:00',
        endTime: '12:00',
        kind: 'AVAILABLE',
      },
      {
        weekday: 'MONDAY',
        weekId: null,
        startTime: '14:00',
        endTime: '18:00',
        kind: 'AVAILABLE',
      },
      {
        weekday: 'TUESDAY',
        weekId: 1,
        startTime: '08:00',
        endTime: '18:00',
        kind: 'UNAVAILABLE',
      },
    ];

    expect(validateAvailabilitiesList(list)).toBeNull();
  });

  it('autorise un créneau souhaité (PREFERRED) à affiner une plage AVAILABLE sans conflit, mais pas une plage UNAVAILABLE', () => {
    const withAvailable: AvailabilityConflictCheckItem[] = [
      { weekday: 'TUESDAY', weekId: null, startTime: '08:00', endTime: '18:00', kind: 'AVAILABLE' },
      { weekday: 'TUESDAY', weekId: null, startTime: '14:00', endTime: '16:00', kind: 'PREFERRED' },
    ];
    expect(validateAvailabilitiesList(withAvailable)).toBeNull();

    const withUnavailable: AvailabilityConflictCheckItem[] = [
      {
        weekday: 'TUESDAY',
        weekId: null,
        startTime: '13:00',
        endTime: '15:00',
        kind: 'UNAVAILABLE',
      },
      { weekday: 'TUESDAY', weekId: null, startTime: '14:00', endTime: '16:00', kind: 'PREFERRED' },
    ];
    expect(validateAvailabilitiesList(withUnavailable)).not.toBeNull();
  });
});

describe('updateYearSchema : pause déjeuner (#232)', () => {
  it('accepte 1 h de pause entre 12:00 et 14:00', () => {
    expect(
      updateYearSchema.safeParse({
        lunchStartTime: '12:00',
        lunchEndTime: '14:00',
        lunchMinutes: 60,
      }).success,
    ).toBe(true);
  });

  it('refuse une durée plus longue que sa fenêtre', () => {
    expect(
      updateYearSchema.safeParse({
        lunchStartTime: '12:00',
        lunchEndTime: '13:00',
        lunchMinutes: 90,
      }).success,
    ).toBe(false);
  });

  it('refuse une pause hors de la grille de 30 min', () => {
    expect(
      updateYearSchema.safeParse({
        lunchStartTime: '12:15',
        lunchEndTime: '14:00',
        lunchMinutes: 60,
      }).success,
    ).toBe(false);
    expect(
      updateYearSchema.safeParse({
        lunchStartTime: '12:00',
        lunchEndTime: '14:00',
        lunchMinutes: 45,
      }).success,
    ).toBe(false);
  });
});

describe('Schémas des jours fériés', () => {
  it("ne remplit pas les champs absents d'une modification partielle", () => {
    expect(updateHolidaySchema.parse({ name: 'Pont' })).toEqual({ name: 'Pont' });
    expect(updateHolidaySchema.parse({ isActive: false })).toEqual({ isActive: false });
  });

  it('accepte une zone scolaire connue ou aucune zone', () => {
    expect(syncHolidaysSchema.parse({})).toEqual({});
    expect(syncHolidaysSchema.parse({ zone: 'Zone B' })).toEqual({ zone: 'Zone B' });
    expect(syncHolidaysSchema.safeParse({ zone: 'Zone Z' }).success).toBe(false);
  });
});

describe('updateYearSchema : année et pause déjeuner ensemble', () => {
  it('accepte le nom, la date de rentrée et la zone sans pause', () => {
    expect(
      updateYearSchema.safeParse({
        name: '2026-2027',
        startDate: '2026-09-01',
        schoolZone: 'Zone A',
      }).success,
    ).toBe(true);
  });

  it('refuse une pause incomplète', () => {
    expect(updateYearSchema.safeParse({ lunchStartTime: '12:00' }).success).toBe(false);
    expect(
      updateYearSchema.safeParse({ name: 'X', lunchStartTime: '12:00', lunchEndTime: '14:00' })
        .success,
    ).toBe(false);
  });
});

describe('wantsSameRoom d’un utilisateur', () => {
  const user = {
    username: 'jdupont',
    email: 'j.dupont@example.com',
    firstName: 'Jean',
    lastName: 'Dupont',
    acronym: 'JDU',
    role: 'VIEWER',
  };

  it('est facultatif à la création : la base le laisse décoché', () => {
    const parsed = createUserSchema.parse(user);
    expect(parsed.wantsSameRoom).toBeUndefined();
    expect(createUserSchema.parse({ ...user, wantsSameRoom: true }).wantsSameRoom).toBe(true);
  });

  it('ne se remet pas à zéro quand une modification ne le mentionne pas', () => {
    // Un défaut dans le schéma de création serait réappliqué ici et décocherait la case
    expect(updateUserSchema.parse({ firstName: 'Jean' })).not.toHaveProperty('wantsSameRoom');
  });

  it('refuse autre chose qu’un booléen', () => {
    expect(updateUserSchema.safeParse({ wantsSameRoom: 'oui' }).success).toBe(false);
  });
});
