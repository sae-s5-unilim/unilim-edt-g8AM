/**
 * Traduction entre le format de la nouvelle API (types de @unilim-edt/shared, en camelCase)
 * et les types historiques du front (types/models, en snake_case).
 *
 * C'est une couche de transition : les composants n'ont pas eu à changer lors du passage à
 * la nouvelle API. L'axe « Front » pourra les faire utiliser directement les types partagés,
 * puis supprimer ce fichier.
 */
import type {
  Availability,
  CreateAvailability,
  Teacher as ApiTeacher,
  Teaching as ApiTeaching,
  User as ApiUser,
  Weekday,
  Year,
} from '@unilim-edt/shared';
import { type Period, PeriodType } from '@/types/models/periods';
import type { Teacher, User } from '@/types/models/teachers';
import type { Teaching } from '@/types/models/teachings';

const WEEKDAYS: Weekday[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
type DayIdEnum = '0' | '1' | '2' | '3' | '4' | '5';

/** Plage saisie, au format historique du front (« disponibilités » qui sont des indisponibilités). */
export interface LegacyAvailability {
  id?: number;
  week_id: number | null;
  day_id_enum: DayIdEnum;
  available_from: string;
  available_to: string;
  is_recurring?: boolean;
}

export const toLegacyAvailability = (a: Availability): LegacyAvailability & { id: number } => ({
  id: a.id,
  week_id: a.weekId,
  day_id_enum: String(WEEKDAYS.indexOf(a.weekday)) as DayIdEnum,
  available_from: a.startTime,
  available_to: a.endTime,
  is_recurring: a.weekId === null,
});

export const fromLegacyAvailability = (a: LegacyAvailability): CreateAvailability => ({
  weekId: a.is_recurring ? null : a.week_id,
  kind: 'UNAVAILABLE',
  weekday: WEEKDAYS[Number(a.day_id_enum)] ?? 'MONDAY',
  startTime: a.available_from.slice(0, 5),
  endTime: a.available_to.slice(0, 5),
});

export const toPeriods = (year: Year): Period[] =>
  year.periods.map((p) => ({
    id: p.id,
    name: `${year.periodicity === 'SEMESTER' ? 'Semestre' : 'Trimestre'} ${p.number}`,
    type: year.periodicity === 'SEMESTER' ? PeriodType.SEMESTER : PeriodType.TRIMESTER,
  }));

export const toLegacyUser = (u: ApiUser): User & { role: ApiUser['role'] } => ({
  id: u.id,
  name: `${u.firstName} ${u.lastName}`,
  acronym: u.acronym,
  username: u.username,
  firstname: u.firstName,
  lastname: u.lastName,
  email: u.email,
  roleId: 0,
  role: u.role,
});

export const toLegacyTeacher = (t: ApiTeacher): Teacher => ({
  id: t.id,
  name: `${t.firstName} ${t.lastName}`,
  acronym: t.acronym,
  code: t.acronym,
  firstname: t.firstName,
  lastname: t.lastName,
  user: {
    id: t.userId,
    name: `${t.firstName} ${t.lastName}`,
    acronym: t.acronym,
    username: '',
    firstname: t.firstName,
    lastname: t.lastName,
    email: '',
    roleId: 0,
  },
});

export const toLegacyTeaching = (t: ApiTeaching, periods: Period[] = []): Teaching => {
  const period = periods.find((p) => p.id === t.periodId);
  return {
    id: t.id,
    name: t.title,
    title: t.title,
    period,
    apogee_code: t.apogeeCode,
    year_id: t.yearId,
    initial_cm: t.cm.initial,
    continuing_cm: t.cm.continued ?? undefined,
    initial_td: t.td.initial,
    continuing_td: t.td.continued ?? undefined,
    initial_tp: t.tp.initial,
    continuing_tp: t.tp.continued ?? undefined,
    semester: period?.type === PeriodType.SEMESTER ? t.periodId : null,
    trimester: period?.type === PeriodType.TRIMESTER ? t.periodId : null,
  };
};

/** Enseignement saisi dans les formulaires -> corps attendu par l'API. */
export function fromLegacyTeaching(t: Partial<Teaching>) {
  const periodId = t.period?.id ?? t.semester ?? t.trimester ?? null;
  return {
    apogeeCode: String(t.apogee_code ?? ''),
    title: String(t.title ?? t.name ?? ''),
    periodId: typeof periodId === 'number' ? periodId : null,
    cm: { initial: Number(t.initial_cm ?? 0), continued: t.continuing_cm ?? null },
    td: { initial: Number(t.initial_td ?? 0), continued: t.continuing_td ?? null },
    tp: { initial: Number(t.initial_tp ?? 0), continued: t.continuing_tp ?? null },
  };
}
