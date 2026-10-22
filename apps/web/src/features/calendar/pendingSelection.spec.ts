import { describe, expect, it } from 'vitest';
import { addPendingId } from './pendingSelection';

describe('addPendingId', () => {
  it('ajoute le choix pas encore ajouté', () => {
    expect(addPendingId([1, 2], 3)).toEqual([1, 2, 3]);
  });

  it('accepte un identifiant venu d’une liste déroulante, donc en texte', () => {
    expect(addPendingId([1], '4')).toEqual([1, 4]);
  });

  it('ne change rien quand aucun choix n’est fait', () => {
    const ids = [1, 2];
    expect(addPendingId(ids, '')).toBe(ids);
    expect(addPendingId(ids, null)).toBe(ids);
    expect(addPendingId(ids, undefined)).toBe(ids);
  });

  it('ne change rien si l’identifiant est déjà dans la liste', () => {
    const ids = [1, 2];
    expect(addPendingId(ids, 2)).toBe(ids);
    expect(addPendingId(ids, '2')).toBe(ids);
  });

  it('ignore un identifiant invalide', () => {
    const ids = [1];
    expect(addPendingId(ids, 'abc')).toBe(ids);
    expect(addPendingId(ids, 0)).toBe(ids);
    expect(addPendingId(ids, -3)).toBe(ids);
    expect(addPendingId(ids, 1.5)).toBe(ids);
  });

  it('ne modifie pas la liste d’origine', () => {
    const ids = [1];
    addPendingId(ids, 2);
    expect(ids).toEqual([1]);
  });
});
