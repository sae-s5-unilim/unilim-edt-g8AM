import { describe, expect, it } from 'vitest';
import type { TimetablePostponement } from '@unilim-edt/shared';
import { postponedFromWeek, postponedPlacementLabel } from './postponement';

const base: TimetablePostponement = {
  role: 'REFERENCE',
  entryId: 2,
  weekId: 4,
  weekName: 'S4',
  weekday: null,
  startTime: null,
  durationMinutes: 120,
};

describe('postponedPlacementLabel', () => {
  it('donne le jour et les horaires de l’autre cours une fois placé', () => {
    expect(postponedPlacementLabel({ ...base, weekday: 'TUESDAY', startTime: '10:00' })).toBe(
      'Cours le mardi de 10:00 à 12:00',
    );
  });

  it('calcule la fin quand la durée n’est pas un nombre d’heures entier', () => {
    expect(
      postponedPlacementLabel({
        ...base,
        weekday: 'FRIDAY',
        startTime: '13:30',
        durationMinutes: 90,
      }),
    ).toBe('Cours le vendredi de 13:30 à 15:00');
  });

  it('ne dit rien tant que l’autre cours est en attente', () => {
    expect(postponedPlacementLabel(base)).toBeNull();
  });
});

describe('postponedFromWeek', () => {
  it('donne la semaine d’origine d’une copie reportée', () => {
    expect(postponedFromWeek({ ...base, role: 'COPY', weekName: 'S2' })).toBe('S2');
  });

  it('ne donne rien pour la référence ni pour un cours sans report', () => {
    expect(postponedFromWeek(base)).toBeNull();
    expect(postponedFromWeek(null)).toBeNull();
    expect(postponedFromWeek(undefined)).toBeNull();
  });
});
