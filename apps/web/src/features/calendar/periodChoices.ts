import { PeriodType, type Period } from '@/types/models/periods';

/** Une période du sélecteur d'enseignement : son identifiant en base et son libellé. */
export type PeriodChoice = { id: number; name: string };

/**
 * Périodes de l'année affichée, dans l'ordre reçu de l'API (par numéro). Les identifiants sont
 * ceux de cette année : chaque année, dupliquée ou non, a ses propres périodes en base. Un
 * semestre porte aussi son année de BUT (semestres 1 et 2 : année 1).
 */
export function periodChoices(periods: Pick<Period, 'id' | 'name' | 'type'>[]): PeriodChoice[] {
  return periods.map((period, index) => ({
    id: period.id,
    name:
      period.type === PeriodType.SEMESTER
        ? `Année ${Math.floor(index / 2) + 1} - Semestre ${index + 1}`
        : period.name,
  }));
}

/**
 * Numéros des périodes d'un enseignement pour la pastille du bouton : « 1 », ou « 1-2 » sur
 * toute l'année. « – » quand il n'en a aucune dans l'année affichée.
 */
export function periodNumbersLabel(periodIds: number[], choices: PeriodChoice[]): string {
  const numbers = periodIds
    .map((id) => choices.findIndex((choice) => choice.id === id) + 1)
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
  return numbers.length ? numbers.join('-') : '–';
}
