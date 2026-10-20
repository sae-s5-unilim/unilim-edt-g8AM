import { describe, expect, it } from 'vitest';
import { subgroupWords } from './subgroupLabel';

describe('subgroupWords', () => {
  it('garde le libellé tel quel pour le titre', () => {
    expect(subgroupWords('Demi-groupe').title).toBe('Demi-groupe');
  });

  it('met le libellé en minuscules dans les phrases', () => {
    const words = subgroupWords('Demi-groupe');
    expect(words.lower).toBe('demi-groupe');
    expect(words.nameFieldLabel).toBe('Nom du demi-groupe');
    expect(words.emptyNameMessage).toBe('Le nom du demi-groupe ne peut pas être vide');
  });

  it('suit un libellé personnalisé', () => {
    const words = subgroupWords('Sous-groupe');
    expect(words.nameFieldLabel).toBe('Nom du sous-groupe');
    expect(words.plural).toBe('Sous-groupes');
  });

  it('met le libellé au pluriel sans doubler le « s »', () => {
    expect(subgroupWords('Demi-groupe').plural).toBe('Demi-groupes');
    expect(subgroupWords('Demi-groupes').plural).toBe('Demi-groupes');
  });

  it('laisse un sigle en majuscules', () => {
    expect(subgroupWords('TP').lower).toBe('TP');
    expect(subgroupWords('TP').nameFieldLabel).toBe('Nom du TP');
  });
});
