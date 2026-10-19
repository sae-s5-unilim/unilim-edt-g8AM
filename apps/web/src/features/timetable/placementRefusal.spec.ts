import { describe, expect, it } from 'vitest';
import { refusalMessage, spokenTime } from './placementRefusal';

const base = { day: 'Jeudi', time: '14:00', closed: false, unknown: false };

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
  it('dit où on a essayé de poser le cours, puis pourquoi', () => {
    expect(refusalMessage({ ...base, reason: 'La salle R50 est déjà occupée à ce moment.' })).toBe(
      'Impossible de placer ce cours le jeudi à 14 h. La salle R50 est déjà occupée à ce moment.',
    );
  });

  it('préfère la phrase de l’API aux explications de secours', () => {
    const message = refusalMessage({
      ...base,
      reason: 'NM est indisponible à ce moment.',
      unknown: true,
    });
    expect(message).toContain('NM est indisponible à ce moment.');
    expect(message).not.toContain('réessayez');
  });

  it('explique la fermeture de l’établissement, le samedi comme en semaine', () => {
    expect(refusalMessage({ ...base, day: 'Samedi', time: '14:00', closed: true })).toBe(
      'Impossible de placer ce cours le samedi à 14 h. L’établissement est fermé le samedi après 12 h.',
    );
    expect(refusalMessage({ ...base, day: 'Lundi', time: '19:30', closed: true })).toBe(
      'Impossible de placer ce cours le lundi à 19 h 30. L’établissement est fermé après 19 h 30.',
    );
  });

  it('dit quand les disponibilités du cours n’ont pas pu être lues', () => {
    expect(refusalMessage({ ...base, unknown: true })).toContain('n’ont pas pu être vérifiées');
  });

  it('ne se tait jamais, même sans explication', () => {
    expect(refusalMessage(base)).toBe(
      'Impossible de placer ce cours le jeudi à 14 h. Ce créneau n’est pas disponible pour ce cours.',
    );
  });
});
