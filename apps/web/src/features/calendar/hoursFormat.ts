/** Les heures d'un total, en français : « 12 » -> « 12,0 h », « 1.5 » -> « 1,5 h ». */
export function formatHours(hours: number): string {
  const value = Number.isFinite(hours) ? hours : 0;
  return `${value.toFixed(1).replace('.', ',')} h`;
}

/**
 * Somme des heures des créneaux d'une cellule du calendrier prévisionnel. Une valeur absente ou
 * illisible compte pour zéro.
 */
export function sumHours(contents: ReadonlyArray<{ hours?: number | string | null }> | undefined) {
  return (contents ?? []).reduce((total, content) => {
    const hours = Number(content?.hours ?? 0);
    return Number.isFinite(hours) ? total + hours : total;
  }, 0);
}

/** L'infobulle d'un total : « BUT1 : 12,0 h prévues ». */
export function hoursTooltip(name: string | null | undefined, hours: number): string {
  const label = name ? `${name} : ` : '';
  return `${label}${formatHours(hours)} prévues`;
}
