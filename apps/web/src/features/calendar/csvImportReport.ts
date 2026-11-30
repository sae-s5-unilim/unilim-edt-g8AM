import type { CsvImportResult, SkippedSlot } from '@unilim-edt/shared';

/** Un cours écarté, prêt à afficher : l'intitulé en gras, le détail en dessous, puis la raison. */
export interface SkippedRow {
  key: string;
  label: string;
  detail: string;
  reason: string;
}

/** Les cours écartés d'une même semaine. */
export interface SkippedWeek {
  weekName: string;
  rows: SkippedRow[];
}

export interface CsvImportReport {
  title: string;
  importedBadge: string;
  skippedBadge: string;
  weeks: SkippedWeek[];
}

/** « 90 » -> « 1 h 30 », « 120 » -> « 2 h », « 45 » -> « 45 min ». */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`;
}

const pluralize = (count: number, singular: string, plural: string): string =>
  `${count} ${count > 1 ? plural : singular}`;

/** Numéro d'une semaine (« S5 » -> 5), pour trier S5 avant S10 ; sans numéro, en dernier. */
const weekNumber = (name: string): number => {
  const digits = name.replace(/\D/g, '');
  return digits ? Number(digits) : Number.POSITIVE_INFINITY;
};

const toRow = (slot: SkippedSlot, index: number): SkippedRow => {
  const teaching = [slot.teachingCode, slot.teachingTitle].filter(Boolean).join(' ');
  const parts = [slot.courseType, slot.audience, formatDuration(slot.durationMinutes)];
  if (slot.teacherName) parts.push(slot.teacherName);
  return {
    key: `${slot.weekName}-${index}`,
    label: teaching,
    detail: parts.filter(Boolean).join(' · '),
    reason: slot.reason,
  };
};

/**
 * Bande affichée à la fin d'un import : null s'il n'y a rien à signaler. Les cours sont groupés
 * par semaine (S5 avant S10), dans l'ordre du fichier à l'intérieur d'une semaine.
 */
export function buildCsvImportReport(result: CsvImportResult): CsvImportReport | null {
  const skipped = result.skippedSlots;
  if (skipped.length === 0) return null;

  const weeks = new Map<string, SkippedSlot[]>();
  for (const slot of skipped) {
    const list = weeks.get(slot.weekName) ?? [];
    list.push(slot);
    weeks.set(slot.weekName, list);
  }

  return {
    title: 'Import du prévisionnel terminé, certains cours n’ont pas été importés',
    importedBadge: pluralize(result.importedCount, 'importé', 'importés'),
    skippedBadge: pluralize(skipped.length, 'non importé', 'non importés'),
    weeks: [...weeks.entries()]
      .sort(([a], [b]) => weekNumber(a) - weekNumber(b))
      .map(([weekName, slots]) => ({ weekName, rows: slots.map(toRow) })),
  };
}
