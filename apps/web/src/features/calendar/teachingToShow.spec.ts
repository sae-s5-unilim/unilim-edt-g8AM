import { describe, expect, it } from 'vitest';
import { teachingToShow } from './teachingToShow';

const teachings = [{ id: 10 }, { id: 11 }, { id: 12 }];

describe('teachingToShow', () => {
  it('garde l’enseignement choisi s’il est dans la liste', () => {
    expect(teachingToShow(teachings, 11)).toEqual({ id: 11 });
  });

  it('prend le premier quand l’enseignement choisi n’est pas dans la liste', () => {
    expect(teachingToShow(teachings, 99)).toEqual({ id: 10 });
  });

  it('prend le premier quand aucun enseignement n’est choisi', () => {
    expect(teachingToShow(teachings, null)).toEqual({ id: 10 });
    expect(teachingToShow(teachings, undefined)).toEqual({ id: 10 });
  });

  it('ne garde rien pour une année sans enseignement', () => {
    expect(teachingToShow([], 11)).toBeNull();
    expect(teachingToShow([], null)).toBeNull();
  });
});
