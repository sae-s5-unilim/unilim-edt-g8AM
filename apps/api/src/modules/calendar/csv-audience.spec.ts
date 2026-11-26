import { describe, expect, it } from 'vitest';
import { resolveCsvAudience, type CsvPromotion } from './csv-audience';

const sg = (id: number, name: string, archived = false) => ({ id, name, archived });

const promotions: CsvPromotion[] = [
  // Volontairement dans le désordre : le tri par nom donne BUT1, BUT2, BUT3
  {
    id: 30,
    name: 'BUT3',
    groups: [
      { id: 7, name: 'G7', archived: false, subgroups: [sg(70, 'G7A'), sg(71, 'G7B')] },
      { id: 8, name: 'G8', archived: false, subgroups: [] },
    ],
  },
  {
    id: 10,
    name: 'BUT1',
    groups: [
      { id: 1, name: 'G1', archived: false, subgroups: [sg(10, 'G1A'), sg(11, 'G1B')] },
      { id: 2, name: 'G2', archived: false, subgroups: [sg(12, 'G2A')] },
    ],
  },
  {
    id: 20,
    name: 'BUT2',
    groups: [
      { id: 4, name: 'G4', archived: false, subgroups: [sg(40, 'G4A'), sg(41, 'G4B')] },
      { id: 5, name: 'G5', archived: false, subgroups: [sg(50, 'G5A')] },
    ],
  },
];

describe('resolveCsvAudience', () => {
  it('range le code 0 dans la promotion entière, triée par nom', () => {
    expect(resolveCsvAudience(promotions, 2, '0', 'TD')).toMatchObject({
      ok: true,
      promotionId: 20,
    });
  });

  it('range un CM dans la promotion même avec un code de groupe', () => {
    const res = resolveCsvAudience(promotions, 3, '211', 'CM');
    expect(res).toMatchObject({ ok: true, promotionId: 30 });
    expect(res.ok && res.groupId).toBeUndefined();
  });

  it('prend le groupe par position quand aucun nom ne correspond', () => {
    expect(resolveCsvAudience(promotions, 2, '21', 'TD')).toMatchObject({
      ok: true,
      promotionId: 20,
      groupId: 4,
    });
    expect(resolveCsvAudience(promotions, 3, '32', 'TD')).toMatchObject({ groupId: 8 });
  });

  it('préfère le groupe nommé G<n> à la position', () => {
    const promo: CsvPromotion[] = [
      {
        id: 1,
        name: 'BUT1',
        groups: [
          { id: 1, name: 'G1', archived: false, subgroups: [] },
          { id: 3, name: 'G3', archived: false, subgroups: [] },
          { id: 2, name: 'G2', archived: false, subgroups: [] },
        ],
      },
    ];
    expect(resolveCsvAudience(promo, 1, '13', 'TD')).toMatchObject({ groupId: 3 });
  });

  it('range un code à 3 chiffres dans le sous-groupe', () => {
    expect(resolveCsvAudience(promotions, 2, '211', 'TD')).toMatchObject({
      ok: true,
      groupId: 4,
      subgroupId: 40,
      audience: 'G4A',
    });
    expect(resolveCsvAudience(promotions, 3, '312', 'TP')).toMatchObject({ subgroupId: 71 });
  });

  it('range un TP à 2 chiffres dans le premier sous-groupe du groupe', () => {
    expect(resolveCsvAudience(promotions, 1, '11', 'TP')).toMatchObject({ subgroupId: 10 });
  });

  it('ignore les groupes et sous-groupes archivés pour la position', () => {
    const promo: CsvPromotion[] = [
      {
        id: 1,
        name: 'BUT1',
        groups: [
          { id: 1, name: 'X', archived: true, subgroups: [] },
          {
            id: 2,
            name: 'Y',
            archived: false,
            subgroups: [sg(20, 'Y1', true), sg(21, 'Y2')],
          },
        ],
      },
    ];
    expect(resolveCsvAudience(promo, 1, '111', 'TD')).toMatchObject({
      groupId: 2,
      subgroupId: 21,
    });
  });

  it('signale une promotion introuvable', () => {
    const res = resolveCsvAudience(promotions, 4, '411', 'TD');
    expect(res.ok).toBe(false);
    expect(!res.ok && res.reason).toContain('Promotion introuvable');
  });

  it('signale un groupe introuvable avec le nom de la promotion', () => {
    expect(resolveCsvAudience(promotions, 3, '33', 'TD')).toMatchObject({
      ok: false,
      reason: 'Groupe introuvable : pas de groupe n°3 dans la promotion BUT3 (code 33).',
    });
  });

  it('signale un sous-groupe introuvable', () => {
    const res = resolveCsvAudience(promotions, 3, '321', 'TD');
    expect(res.ok).toBe(false);
    expect(!res.ok && res.reason).toContain('Sous-groupe introuvable');
  });

  it('signale un code invalide', () => {
    expect(resolveCsvAudience(promotions, 1, '5', 'TD')).toMatchObject({ ok: false });
    expect(resolveCsvAudience(promotions, 1, '1234', 'TD')).toMatchObject({ ok: false });
  });
});
