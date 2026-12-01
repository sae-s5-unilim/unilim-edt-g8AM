import { describe, expect, it } from 'vitest';
import {
  countLeaves,
  evenLeaves,
  leavesPerChild,
  LEAF_ROW_HEIGHT,
  MIN_WEEK_ROW_HEIGHT,
  weekRowHeight,
} from './weekRowHeight';

const subgroups = (n: number) => Array.from({ length: n }, () => ({}));
const group = (subgroupCount: number) => ({ groups: subgroups(subgroupCount) });

describe('countLeaves', () => {
  it('compte une ligne pour un groupe sans sous-groupe', () => {
    expect(countLeaves({})).toBe(1);
    expect(countLeaves({ groups: [] })).toBe(1);
  });

  it('additionne les sous-groupes à tous les niveaux', () => {
    // BUT1 : trois groupes de deux demi-groupes
    expect(countLeaves({ groups: [group(2), group(2), group(2)] })).toBe(6);
    // BUT3 : un groupe de deux demi-groupes, un groupe d'un seul
    expect(countLeaves({ groups: [group(2), group(1)] })).toBe(3);
  });
});

describe('leavesPerChild et evenLeaves', () => {
  it('donne à chaque groupe la hauteur du plus grand, même avec un seul demi-groupe', () => {
    // BUT3 : G7 a deux demi-groupes, G8 un seul ; G8 prend quand même deux lignes
    const but3 = { groups: [group(2), group(1)] };
    expect(leavesPerChild(but3)).toBe(2);
    expect(evenLeaves(but3)).toBe(4);
  });

  it('ne change rien quand tous les groupes ont la même taille', () => {
    const but1 = { groups: [group(2), group(2), group(2)] };
    expect(evenLeaves(but1)).toBe(countLeaves(but1));
  });

  it('compte une ligne pour un public sans groupe', () => {
    expect(leavesPerChild({})).toBe(1);
    expect(evenLeaves({ groups: [] })).toBe(1);
  });
});

describe('weekRowHeight', () => {
  it('garde la hauteur minimale pour une semaine peu chargée', () => {
    const week = { groups: [{ groups: [group(2), group(2), group(2)] }] };
    expect(weekRowHeight(week)).toBe(MIN_WEEK_ROW_HEIGHT);
  });

  it('allonge une semaine qui réunit plusieurs promotions (#334)', () => {
    const week = {
      groups: [
        { groups: [group(2), group(2), group(2)] }, // BUT1 : 6 lignes
        { groups: [group(2), group(2)] }, // BUT2 : 4 lignes
        { groups: [group(2), group(1)] }, // BUT3 : 4 lignes, G8 aussi haut que G7
      ],
    };
    expect(weekRowHeight(week)).toBe(14 * LEAF_ROW_HEIGHT);
    expect(weekRowHeight(week)).toBeGreaterThan(MIN_WEEK_ROW_HEIGHT);
  });

  it('accepte une semaine sans groupe', () => {
    expect(weekRowHeight({})).toBe(MIN_WEEK_ROW_HEIGHT);
    expect(weekRowHeight({ groups: [] })).toBe(MIN_WEEK_ROW_HEIGHT);
  });
});
