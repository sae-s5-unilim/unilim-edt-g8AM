import type { Teaching } from '@/types/models/teachings';

const hours = (n: number): string => `${n.toLocaleString('fr-FR')} h`;

/**
 * Ligne sous l'intitulé dans la liste (maquette, #404) : volumes de la formation initiale,
 * « CM 10 h · TD 12 h · TP 16 h » (les types à 0 h sont omis).
 */
export function teachingListDetail(
  teaching: Pick<Teaching, 'initial_cm' | 'initial_td' | 'initial_tp'>,
): string {
  const parts = (
    [
      ['CM', teaching.initial_cm],
      ['TD', teaching.initial_td],
      ['TP', teaching.initial_tp],
    ] as const
  )
    .filter(([, value]) => (value ?? 0) > 0)
    .map(([type, value]) => `${type} ${hours(value ?? 0)}`);
  return parts.length ? parts.join(' · ') : 'Aucun volume saisi';
}
