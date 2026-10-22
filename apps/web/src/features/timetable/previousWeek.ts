/**
 * Semaine qui précède `current` dans l'année : celle dont le numéro vaut un de moins. Les numéros
 * se suivent (les vacances ne sont pas des semaines) ; la semaine 1 n'a pas de précédente.
 */
export function previousWeek<W extends { week_number: number }>(
  weeks: readonly W[],
  current: W | undefined,
): W | null {
  if (!current || current.week_number <= 1) return null;
  return weeks.find((week) => week.week_number === current.week_number - 1) ?? null;
}
