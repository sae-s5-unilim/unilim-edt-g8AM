import { describe, expect, it } from 'vitest';
import type { EdtYearGroups } from '@/types/models/edt';
import { findMatchingYear, formatSelectedGroupDisplay } from './selectedGroupDisplay';

const sampleYears: EdtYearGroups[] = [
  {
    id: 1,
    label: 'BUT1',
    groups: [
      { id: 1, name: 'G1', type: 'group' },
      { id: 1, name: 'G1A', type: 'subgroup' },
      { id: 2, name: 'G1B', type: 'subgroup' },
      { id: 2, name: 'G2', type: 'group' },
      { id: 3, name: 'G2A', type: 'subgroup' },
      { id: 4, name: 'G2B', type: 'subgroup' },
    ],
  },
  {
    id: 2,
    label: 'BUT2',
    groups: [
      { id: 3, name: 'G3', type: 'group' },
      { id: 4, name: 'G4', type: 'group' },
      { id: 5, name: 'G4A', type: 'subgroup' },
      { id: 6, name: 'G4B', type: 'subgroup' },
    ],
  },
  {
    id: 3,
    label: 'Promo 2025',
    groups: [{ id: 10, name: 'GA', type: 'group' }],
  },
];

describe('formatSelectedGroupDisplay', () => {
  it('renvoie le texte par défaut quand rien n’est sélectionné', () => {
    expect(formatSelectedGroupDisplay(null, sampleYears)).toBe('Sélectionner un groupe');
    expect(formatSelectedGroupDisplay('', sampleYears)).toBe('Sélectionner un groupe');
  });

  it('affiche le nom du groupe sans collision avec un sous-groupe du même identifiant', () => {
    // Groupe G1 (id 1) alors que le sous-groupe G1A a aussi id 1
    expect(formatSelectedGroupDisplay('GROUP::1', sampleYears)).toBe('BUT1 · G1');
    // Groupe G2 (id 2) alors que le sous-groupe G1B (id 2) le précède dans la liste
    expect(formatSelectedGroupDisplay('GROUP::2', sampleYears)).toBe('BUT1 · G2');
  });

  it('affiche le nom du sous-groupe sans collision avec un groupe du même identifiant', () => {
    // Sous-groupe G1A (id 1) alors que le groupe G1 a aussi id 1 et le précède
    expect(formatSelectedGroupDisplay('SUBGROUP::1', sampleYears)).toBe('BUT1 · G1A');
    // Sous-groupe G1B (id 2)
    expect(formatSelectedGroupDisplay('SUBGROUP::2', sampleYears)).toBe('BUT1 · G1B');
  });

  it('affiche le bon groupe même si son identifiant existe en tant que sous-groupe dans une autre promotion', () => {
    // Groupe G4 (id 4 dans BUT2), alors que BUT1 contient G2B (subgroup, id 4)
    expect(formatSelectedGroupDisplay('GROUP::4', sampleYears)).toBe('BUT2 · G4');
    // Groupe G3 (id 3 dans BUT2), alors que BUT1 contient G2A (subgroup, id 3)
    expect(formatSelectedGroupDisplay('GROUP::3', sampleYears)).toBe('BUT2 · G3');
  });

  it('affiche la promotion sélectionnée par libellé', () => {
    expect(formatSelectedGroupDisplay('PROMO::BUT1', sampleYears)).toBe('Promo BUT1');
    expect(formatSelectedGroupDisplay('PROMO::BUT2', sampleYears)).toBe('Promo BUT2');
  });

  it('affiche la promotion sélectionnée par identifiant numérique', () => {
    expect(formatSelectedGroupDisplay('PROMO::1', sampleYears)).toBe('Promo BUT1');
    expect(formatSelectedGroupDisplay('PROMO::2', sampleYears)).toBe('Promo BUT2');
  });

  it('n’ajoute pas « Promo » en double si le libellé commence déjà par « Promo »', () => {
    expect(formatSelectedGroupDisplay('PROMO::Promo 2025', sampleYears)).toBe('Promo 2025');
  });

  it('prend en compte une sélection directe par nom de promo', () => {
    expect(formatSelectedGroupDisplay('BUT1', sampleYears)).toBe('Promo BUT1');
  });

  it('prend en compte une sélection legacy par nom direct de groupe ou sous-groupe', () => {
    expect(formatSelectedGroupDisplay('G1', sampleYears)).toBe('BUT1 · G1');
    expect(formatSelectedGroupDisplay('G1A', sampleYears)).toBe('BUT1 · G1A');
  });

  it('renvoie le texte par défaut pour une valeur inconnue', () => {
    expect(formatSelectedGroupDisplay('GROUP::999', sampleYears)).toBe('Sélectionner un groupe');
    expect(formatSelectedGroupDisplay('SUBGROUP::999', sampleYears)).toBe('Sélectionner un groupe');
  });
});

describe('findMatchingYear', () => {
  it('trouve la bonne promotion pour un groupe', () => {
    expect(findMatchingYear('GROUP::1', sampleYears)?.label).toBe('BUT1');
    expect(findMatchingYear('GROUP::4', sampleYears)?.label).toBe('BUT2');
  });

  it('trouve la bonne promotion pour un sous-groupe', () => {
    expect(findMatchingYear('SUBGROUP::1', sampleYears)?.label).toBe('BUT1');
    expect(findMatchingYear('SUBGROUP::5', sampleYears)?.label).toBe('BUT2');
  });

  it('trouve la promotion sélectionnée par préfixe PROMO', () => {
    expect(findMatchingYear('PROMO::BUT1', sampleYears)?.label).toBe('BUT1');
    expect(findMatchingYear('PROMO::1', sampleYears)?.label).toBe('BUT1');
  });

  it('trouve la promotion sélectionnée par libellé direct', () => {
    expect(findMatchingYear('BUT2', sampleYears)?.label).toBe('BUT2');
  });

  it('renvoie null si rien ne correspond', () => {
    expect(findMatchingYear(null, sampleYears)).toBeNull();
    expect(findMatchingYear('GROUP::999', sampleYears)).toBeNull();
  });
});
