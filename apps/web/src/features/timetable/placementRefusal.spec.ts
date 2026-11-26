import { describe, expect, it } from 'vitest';
import { refusalMessage, spokenTime } from './placementRefusal';

// R1.02 (2 h) lâché le jeudi : il viserait 8 h - 10 h
const base = {
  code: 'R1.02',
  wasPlaced: true,
  day: 'Jeudi',
  start: 8 * 60,
  end: 10 * 60,
  closed: false,
  unknown: false,
};

describe('spokenTime', () => {
  it('écrit les heures pleines sans minutes', () => {
    expect(spokenTime('14:00')).toBe('14 h');
    expect(spokenTime('08:00')).toBe('8 h');
  });

  it('écrit les demi-heures avec deux chiffres', () => {
    expect(spokenTime('08:30')).toBe('8 h 30');
    expect(spokenTime('13:30')).toBe('13 h 30');
  });
});

describe('refusalMessage', () => {
  it('dit ce que devient le cours et où on a essayé de le poser, puis chaque raison', () => {
    const reasons = [
      'G1A a déjà R1.10 Anglais (TP, JP) de 08:00 à 10:00.',
      'CE a déjà R1.02 Développement d’interfaces web (TD, G2) de 08:00 à 10:00.',
    ];
    expect(refusalMessage({ ...base, reasons })).toEqual({
      title: 'R1.02 revient à sa place : impossible le jeudi de 8 h à 10 h',
      reasons,
    });
  });

  it('dit qu’un cours en attente y reste', () => {
    expect(refusalMessage({ ...base, wasPlaced: false, reasons: ['…'] }).title).toBe(
      'R1.02 reste en attente : impossible le jeudi de 8 h à 10 h',
    );
  });

  it('préfère les phrases de l’API aux explications de secours', () => {
    const message = refusalMessage({
      ...base,
      reasons: ['NM est indisponible à ce moment.'],
      unknown: true,
    });
    expect(message.reasons).toEqual(['NM est indisponible à ce moment.']);
  });

  it('explique la fermeture de l’établissement, le samedi comme en semaine', () => {
    expect(refusalMessage({ ...base, day: 'Samedi', closed: true }).reasons).toEqual([
      'L’établissement ferme à 13 h le samedi.',
    ]);
    expect(refusalMessage({ ...base, day: 'Lundi', closed: true }).reasons).toEqual([
      'L’établissement ferme à 19 h 30.',
    ]);
  });

  it('dit quand les disponibilités du cours n’ont pas pu être lues', () => {
    expect(refusalMessage({ ...base, unknown: true }).reasons[0]).toContain(
      'n’ont pas pu être vérifiées',
    );
  });

  it('ne se tait jamais, même sans explication', () => {
    expect(refusalMessage(base).reasons).toEqual([
      'Ce créneau n’est pas disponible pour ce cours.',
    ]);
  });
});
