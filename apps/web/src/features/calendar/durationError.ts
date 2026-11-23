/**
 * Contrôle des durées saisies dans les fenêtres de cours. Les champs ont un pas (30 min, 0,5 h) :
 * le navigateur refuserait une autre valeur avec un message obscur (« les deux valeurs valides les
 * plus proches sont… »). Les formulaires le désactivent (`novalidate`) et affichent ce message-ci,
 * qui dit quoi choisir.
 */

const toNumber = (value: number | string | null | undefined): number =>
  value === '' || value === null || value === undefined ? Number.NaN : Number(value);

/** « 1.5 » -> « 1,5 », « 2 » -> « 2 ». */
const frenchNumber = (value: number): string => String(value).replace('.', ',');

/**
 * Message d'erreur d'une durée en minutes (cours de l'emploi du temps), ou `null` si elle est
 * valable : 30, 60, 90…
 */
export function minutesError(value: number | string | null | undefined): string | null {
  const minutes = toNumber(value);
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return 'Indiquez une durée en minutes : 30, 60, 90…';
  }
  if (minutes % 30 === 0) return null;

  const below = Math.floor(minutes / 30) * 30;
  const above = below + 30;
  const choice = below > 0 ? `${below} ou ${above} min` : `${above} min`;
  return `${frenchNumber(minutes)} min n'est pas possible : la durée va de 30 en 30 minutes. Choisissez ${choice}.`;
}

/**
 * Message d'erreur d'un nombre d'heures (créneau du calendrier prévisionnel), ou `null` s'il est
 * valable : 0,5 ; 1 ; 1,5… jusqu'à `max` s'il est donné.
 */
export function hoursError(value: number | string | null | undefined, max?: number): string | null {
  const hours = toNumber(value);
  if (!Number.isFinite(hours) || hours <= 0) {
    return 'Indiquez un nombre d’heures : 0,5 ; 1 ; 1,5…';
  }
  if (max !== undefined && hours > max) {
    return `${frenchNumber(hours)} h dépasse le maximum de ${frenchNumber(max)} h pour un créneau.`;
  }
  const halves = hours * 2;
  if (Math.abs(halves - Math.round(halves)) < 1e-9) return null;

  const below = Math.floor(halves) / 2;
  const above = below + 0.5;
  const choice =
    below > 0 ? `${frenchNumber(below)} h ou ${frenchNumber(above)} h` : `${frenchNumber(above)} h`;
  return `${frenchNumber(hours)} h n'est pas possible : les heures vont de demi-heure en demi-heure. Choisissez ${choice}.`;
}
