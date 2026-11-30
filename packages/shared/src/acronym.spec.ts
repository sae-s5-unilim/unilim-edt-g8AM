import { describe, expect, it } from 'vitest';
import { lettersOnly, suggestAcronym } from './acronym.js';

describe('lettersOnly', () => {
  it('retire accents, tirets, espaces et apostrophes, et passe en majuscules', () => {
    expect(lettersOnly('Hügel')).toBe('HUGEL');
    expect(lettersOnly("d'Artagnan-Léa")).toBe('DARTAGNANLEA');
    expect(lettersOnly('  ')).toBe('');
  });
});

describe('suggestAcronym', () => {
  it('prend l’initiale du prénom puis celle du nom', () => {
    expect(suggestAcronym('Louis', 'Biard', [])).toBe('LB');
    expect(suggestAcronym('Thomas', 'Hügel', [])).toBe('TH');
  });

  it('ajoute les lettres suivantes du nom quand l’acronyme est déjà pris', () => {
    // L'exemple du ticket : Louis Biard, Louise Bidon, Luc Bigar
    const taken = new Set<string>();
    const proposals = [
      ['Louis', 'Biard'],
      ['Louise', 'Bidon'],
      ['Luc', 'Bigar'],
    ].map(([first, last]) => {
      const acronym = suggestAcronym(first!, last!, taken);
      taken.add(acronym!);
      return acronym;
    });

    expect(proposals).toEqual(['LB', 'LBI', 'LBG']);
  });

  it('ne dépasse jamais trois lettres', () => {
    const taken = new Set<string>();
    for (let i = 0; i < 6; i++) {
      const acronym = suggestAcronym('Louis', 'Biard', taken);
      if (acronym === null) break;
      expect(acronym.length).toBeLessThanOrEqual(3);
      taken.add(acronym);
    }
    expect(taken.size).toBe(6);
  });

  it('ignore la casse des acronymes déjà pris', () => {
    expect(suggestAcronym('Louis', 'Biard', ['lb'])).toBe('LBI');
  });

  it('puise dans le prénom quand toutes les lettres du nom sont prises', () => {
    // Nom d'une seule lettre : il ne reste que les lettres du prénom
    expect(suggestAcronym('Louis', 'B', [])).toBe('LB');
    expect(suggestAcronym('Louis', 'B', ['LB'])).toBe('LOB');
  });

  it('ne propose rien sans prénom, sans nom, ou quand tout est pris', () => {
    expect(suggestAcronym('', 'Biard', [])).toBeNull();
    expect(suggestAcronym('Louis', '  ', [])).toBeNull();
    expect(suggestAcronym('L', 'B', ['LB'])).toBeNull();
  });
});
