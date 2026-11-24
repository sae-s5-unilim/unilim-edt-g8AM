import { describe, expect, it } from 'vitest';
import type { ServiceAdjustment, TeacherCategory } from '@unilim-edt/shared';
import {
  adjustmentMeta,
  adjustmentTotal,
  categoryOptions,
  dueSummary,
  parseAdjustmentForm,
  signedHours,
} from './serviceAdjustments';

const adjustment = (hours: number, deletedAt: string | null = null): ServiceAdjustment => ({
  id: hours,
  teacherId: 1,
  hours,
  comment: 'raison',
  author: 'Malik Moussaoui',
  createdAt: '2026-11-24T10:00:00.000Z',
  deletedAt,
  deletedBy: null,
  deletionComment: null,
});

const EC = { name: 'Enseignant-chercheur', dueHours: 184 };

describe('dueSummary', () => {
  it('écrit le calcul avec les ajustements non supprimés', () => {
    const list = [adjustment(-32), adjustment(8), adjustment(-50, '2026-11-25T10:00:00.000Z')];
    expect(dueSummary(EC, list)).toBe("184 h (Enseignant-chercheur) − 24 h d'ajustements = 160 h");
  });

  it('ne parle pas d’ajustements quand il n’y en a pas', () => {
    expect(dueSummary(EC, [])).toBe('184 h (Enseignant-chercheur) = 184 h');
  });

  it('dit qu’il n’y a pas d’heures dues sans catégorie ni ajustement', () => {
    expect(dueSummary({ name: 'Vacataire', dueHours: null }, [])).toBe(
      "Pas d'heures dues (Vacataire).",
    );
    expect(dueSummary(null, [])).toBe("Pas d'heures dues (catégorie non définie).");
  });

  it('part de zéro pour un vacataire qui a des ajustements', () => {
    expect(dueSummary({ name: 'Vacataire', dueHours: null }, [adjustment(12)])).toBe(
      "0 h (Vacataire) + 12 h d'ajustements = 12 h",
    );
  });
});

describe('parseAdjustmentForm', () => {
  it('donne des heures négatives pour un retrait, virgule acceptée', () => {
    expect(parseAdjustmentForm(-1, '4,5', 'Décharge')).toEqual({
      ok: true,
      value: { hours: -4.5, comment: 'Décharge' },
    });
  });

  it('refuse un commentaire vide et des heures absentes ou hors demi-heure', () => {
    expect(parseAdjustmentForm(1, '8', '   ').ok).toBe(false);
    expect(parseAdjustmentForm(1, '', 'raison').ok).toBe(false);
    expect(parseAdjustmentForm(1, '0,3', 'raison').ok).toBe(false);
  });
});

describe('affichage', () => {
  it('signe les heures et totalise les seuls ajustements actifs', () => {
    expect(signedHours(8)).toBe('+ 8 h');
    expect(signedHours(-32)).toBe('− 32 h');
    expect(adjustmentTotal([adjustment(8), adjustment(-4, '2026-11-25T10:00:00.000Z')])).toBe(8);
  });

  it('nomme l’auteur, ou dit que son compte n’existe plus', () => {
    expect(adjustmentMeta(null, '2026-11-24T10:00:00.000Z')).toMatch(/^Compte supprimé · /);
  });

  it('propose « Non définie » puis chaque catégorie avec ses heures dues', () => {
    const categories = [
      { id: 1, name: 'Enseignant', dueHours: 396 },
      { id: 3, name: 'Vacataire', dueHours: null },
    ] as TeacherCategory[];
    expect(categoryOptions(categories)).toEqual([
      { label: 'Non définie', value: null },
      { label: 'Enseignant (396 h)', value: 1 },
      { label: "Vacataire (pas d'heures dues)", value: 3 },
    ]);
  });
});
