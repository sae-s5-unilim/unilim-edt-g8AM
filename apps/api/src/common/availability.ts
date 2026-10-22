const DAY_START_MINUTES = 8 * 60;
const DAY_END_MINUTES = 19 * 60 + 30;

export interface AvailabilityRule {
  kind: string;
  startTime: Date;
  endTime: Date;
  recurrent?: boolean;
  weekId?: number | null;
}

export interface MinuteRange {
  start: number;
  end: number;
}

function toMinutes(value: Date): number {
  return value.getUTCHours() * 60 + value.getUTCMinutes();
}

function mergeRanges(ranges: MinuteRange[]): MinuteRange[] {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const merged: MinuteRange[] = [];
  for (const range of sorted) {
    const previous = merged.at(-1);
    if (previous && range.start <= previous.end) {
      previous.end = Math.max(previous.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

function gapsFromAvailable(available: MinuteRange[]): MinuteRange[] {
  const mergedAvailable = mergeRanges(available);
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
  return gaps;
}

function subtractRanges(sources: MinuteRange[], cuts: MinuteRange[]): MinuteRange[] {
  let current = [...sources];
  for (const cut of cuts) {
    const next: MinuteRange[] = [];
    for (const r of current) {
      if (cut.end <= r.start || cut.start >= r.end) {
        next.push(r);
      } else {
        if (r.start < cut.start) {
          next.push({ start: r.start, end: cut.start });
        }
        if (cut.end < r.end) {
          next.push({ start: cut.end, end: r.end });
        }
      }
    }
    current = next;
  }
  return current;
}

function isExceptionalRule(rule: AvailabilityRule): boolean {
  return rule.recurrent === false && rule.weekId !== null;
}

/**
 * Interprète les règles saisies en plages effectivement indisponibles.
 *
 * Les plages AVAILABLE adjacentes ou chevauchantes forment une seule plage continue :
 * une activité qui les traverse reste donc autorisée.
 * Les règles exceptionnelles (non récurrentes, liées à une semaine précise) sont prioritaires
 * sur les règles récurrentes.
 */
export function toUnavailableRanges(rules: AvailabilityRule[]): MinuteRange[] {
  const recurringRules = rules.filter((r) => !isExceptionalRule(r));
  const exceptionalRules = rules.filter((r) => isExceptionalRule(r));

  const recUnavail = recurringRules
    .filter((rule) => rule.kind === 'UNAVAILABLE')
    .map((rule) => ({ start: toMinutes(rule.startTime), end: toMinutes(rule.endTime) }));
  const recAvail = recurringRules
    .filter((rule) => rule.kind === 'AVAILABLE')
    .map((rule) => ({ start: toMinutes(rule.startTime), end: toMinutes(rule.endTime) }));

  const recurringUnavailable =
    recAvail.length > 0 ? [...recUnavail, ...gapsFromAvailable(recAvail)] : recUnavail;

  if (exceptionalRules.length === 0) {
    return recurringUnavailable;
  }

  const excUnavail = exceptionalRules
    .filter((rule) => rule.kind === 'UNAVAILABLE')
    .map((rule) => ({ start: toMinutes(rule.startTime), end: toMinutes(rule.endTime) }));
  const excAvail = exceptionalRules
    .filter((rule) => rule.kind === 'AVAILABLE')
    .map((rule) => ({ start: toMinutes(rule.startTime), end: toMinutes(rule.endTime) }));

  let effectiveUnavailable = recurringUnavailable;

  if (excAvail.length > 0) {
    const overlapsRecurringUnavail = excAvail.some((ea) =>
      recurringUnavailable.some((ru) => ea.start < ru.end && ru.start < ea.end),
    );
    if (recAvail.length > 0 || overlapsRecurringUnavail) {
      effectiveUnavailable = subtractRanges(recurringUnavailable, excAvail);
    } else {
      effectiveUnavailable = [...recurringUnavailable, ...gapsFromAvailable(excAvail)];
    }
  }

  return [...effectiveUnavailable, ...excUnavail];
}
