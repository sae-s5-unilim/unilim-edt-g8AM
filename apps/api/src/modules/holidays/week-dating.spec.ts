import { describe, expect, it } from 'vitest';
import { courseWeekDates, isWeekInVacation, toWeek } from './week-dating';

const day = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);
const iso = (date: Date): string => date.toISOString().slice(0, 10);

describe('isWeekInVacation', () => {
  const monday = day('2025-10-13');

  it('compte la semaine en vacances à partir de trois jours ouvrés', () => {
    // Mercredi à dimanche : mercredi, jeudi, vendredi
    expect(
      isWeekInVacation(monday, [{ startDate: day('2025-10-15'), endDate: day('2025-10-19') }]),
    ).toBe(true);
  });

  it('garde la semaine avec deux jours ouvrés de vacances, ou des vacances le week-end', () => {
    expect(
      isWeekInVacation(monday, [{ startDate: day('2025-10-16'), endDate: day('2025-10-19') }]),
    ).toBe(false);
    expect(
      isWeekInVacation(monday, [{ startDate: day('2025-10-18'), endDate: day('2025-10-19') }]),
    ).toBe(false);
  });

  it('additionne plusieurs périodes', () => {
    expect(
      isWeekInVacation(monday, [
        { startDate: day('2025-10-13'), endDate: day('2025-10-13') },
        { startDate: day('2025-10-16'), endDate: day('2025-10-17') },
      ]),
    ).toBe(true);
  });
});

describe('courseWeekDates', () => {
  it('date les semaines du lundi au samedi, en sautant les semaines de vacances', () => {
    const dates = courseWeekDates(day('2025-10-13'), 3, [
      { startDate: day('2025-10-18'), endDate: day('2025-11-02') },
    ]);
    expect(dates.map(({ startDate, endDate }) => [iso(startDate), iso(endDate)])).toEqual([
      ['2025-10-13', '2025-10-18'],
      ['2025-11-03', '2025-11-08'],
      ['2025-11-10', '2025-11-15'],
    ]);
  });

  it('commence par la semaine de la rentrée si elle tombe en vacances', () => {
    const dates = courseWeekDates(day('2025-10-20'), 1, [
      { startDate: day('2025-10-18'), endDate: day('2025-11-02') },
    ]);
    expect(iso(dates[0]!.startDate)).toBe('2025-11-03');
  });

  it('ne rend rien pour aucune semaine', () => {
    expect(courseWeekDates(day('2025-10-13'), 0, [])).toEqual([]);
  });
});

describe('toWeek', () => {
  it('rend les dates en « AAAA-MM-JJ », ou null', () => {
    expect(
      toWeek({
        id: 1,
        yearId: 2,
        number: 3,
        name: 'S3',
        startDate: day('2025-10-13'),
        endDate: null,
        isCompleted: true,
      }),
    ).toEqual({
      id: 1,
      yearId: 2,
      number: 3,
      name: 'S3',
      startDate: '2025-10-13',
      endDate: null,
      isCompleted: true,
    });
  });
});
