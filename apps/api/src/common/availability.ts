const DAY_START_MINUTES = 8 * 60;
const DAY_END_MINUTES = 19 * 60 + 30;

export interface AvailabilityRule {
  kind: string;
  startTime: Date;
  endTime: Date;
}

export interface MinuteRange {
  start: number;
  end: number;
}

function toMinutes(value: Date): number {
  return value.getUTCHours() * 60 + value.getUTCMinutes();
}

/**
 * Interprète les règles saisies en plages effectivement indisponibles.
 *
 * Les plages AVAILABLE adjacentes ou chevauchantes forment une seule plage continue :
 * une activité qui les traverse reste donc autorisée.
 */
export function toUnavailableRanges(rules: AvailabilityRule[]): MinuteRange[] {
  const unavailable = rules
    .filter((rule) => rule.kind === 'UNAVAILABLE')
    .map((rule) => ({ start: toMinutes(rule.startTime), end: toMinutes(rule.endTime) }));
  const available = rules
    .filter((rule) => rule.kind === 'AVAILABLE')
    .map((rule) => ({ start: toMinutes(rule.startTime), end: toMinutes(rule.endTime) }))
    .sort((a, b) => a.start - b.start);

  if (available.length === 0) {
    return unavailable;
  }

  const mergedAvailable: MinuteRange[] = [];
  for (const range of available) {
    const previous = mergedAvailable.at(-1);
    if (previous && range.start <= previous.end) {
      previous.end = Math.max(previous.end, range.end);
    } else {
      mergedAvailable.push({ ...range });
    }
  }

  const gaps: MinuteRange[] = [];
  let cursor = DAY_START_MINUTES;
  for (const range of mergedAvailable) {
    if (range.start > cursor) {
      gaps.push({ start: cursor, end: range.start });
    }
    cursor = Math.max(cursor, range.end);
  }
  if (cursor < DAY_END_MINUTES) {
    gaps.push({ start: cursor, end: DAY_END_MINUTES });
  }

  return [...unavailable, ...gaps];
}
