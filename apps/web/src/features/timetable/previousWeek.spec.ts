import { describe, expect, it } from 'vitest';
import { previousWeek } from './previousWeek';

const weeks = [1, 2, 3, 9].map((number) => ({ id: number * 10, week_number: number }));

describe('previousWeek', () => {
  it('renvoie la semaine dont le numéro vaut un de moins', () => {
    expect(previousWeek(weeks, weeks[2])).toEqual({ id: 20, week_number: 2 });
  });

  it('n’en renvoie aucune pour la semaine 1', () => {
    expect(previousWeek(weeks, weeks[0])).toBeNull();
  });

  it('n’en renvoie aucune quand la semaine précédente n’existe pas', () => {
    expect(previousWeek(weeks, weeks[3])).toBeNull();
  });

  it('n’en renvoie aucune sans semaine sélectionnée', () => {
    expect(previousWeek(weeks, undefined)).toBeNull();
  });
});
