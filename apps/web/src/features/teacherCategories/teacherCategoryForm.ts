import {
  teacherCategoryInputSchema,
  type TeacherCategory,
  type TeacherCategoryInput,
} from '@unilim-edt/shared';

/** Ligne du tableau des catégories, prête à afficher. */
export interface TeacherCategoryRow {
  id: number;
  name: string;
  dueHours: string;
  weeklyMaxHours: string;
  dailyMaxHours: string;
  maxConsecutiveCourses: string;
  groupDays: string;
  teacherCount: number;
}

/**
 * Saisie de la fenêtre d'ajout ou de modification. Un champ numérique vidé vaut `null` ; un
 * champ texte peut aussi renvoyer une chaîne, d'où `string`.
 */
export interface TeacherCategoryForm {
  name: string;
  dueHours: number | string | null;
  weeklyMaxHours: number | string | null;
  dailyMaxHours: number | string | null;
  maxConsecutiveCourses: number | string | null;
  groupDays: boolean;
}

export type TeacherCategoryField = keyof TeacherCategoryInput;
export type TeacherCategoryFormErrors = Partial<Record<TeacherCategoryField, string>>;

export type ParsedTeacherCategoryForm =
  { ok: true; input: TeacherCategoryInput } | { ok: false; errors: TeacherCategoryFormErrors };

const hoursFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

/** « 396 h », « 192,5 h ». */
export function formatHours(hours: number): string {
  return `${hoursFormat.format(hours)} h`;
}

export function toTeacherCategoryRow(category: TeacherCategory): TeacherCategoryRow {
  return {
    id: category.id,
    name: category.name,
    dueHours: category.dueHours === null ? 'aucune' : formatHours(category.dueHours),
    weeklyMaxHours: formatHours(category.weeklyMaxHours),
    dailyMaxHours: formatHours(category.dailyMaxHours),
    maxConsecutiveCourses: String(category.maxConsecutiveCourses),
    groupDays: category.groupDays ? 'oui' : 'non',
    teacherCount: category.teacherCount,
  };
}

/** Valeurs proposées pour une nouvelle catégorie. */
export function emptyTeacherCategoryForm(): TeacherCategoryForm {
  return {
    name: '',
    dueHours: null,
    weeklyMaxHours: 35,
    dailyMaxHours: 7,
    maxConsecutiveCourses: 3,
    groupDays: false,
  };
}

export function teacherCategoryToForm(category: TeacherCategory): TeacherCategoryForm {
  return {
    name: category.name,
    dueHours: category.dueHours,
    weeklyMaxHours: category.weeklyMaxHours,
    dailyMaxHours: category.dailyMaxHours,
    maxConsecutiveCourses: category.maxConsecutiveCourses,
    groupDays: category.groupDays,
  };
}

/** Champ vide → `null`, virgule décimale acceptée, saisie illisible → `NaN`. */
function toNumber(value: number | string | null): number | null {
  if (value === null) return null;
  if (typeof value === 'number') return value;
  const trimmed = value.trim();
  if (trimmed === '') return null;
  return Number(trimmed.replace(',', '.'));
}

type SchemaIssue = NonNullable<
  ReturnType<typeof teacherCategoryInputSchema.safeParse>['error']
>['issues'][number];

/** Message court sous le champ : les bornes plutôt que le message générique de Zod. */
function issueMessage(issue: SchemaIssue): string {
  if (issue.code === 'too_small' && issue.origin === 'number') {
    return `Au moins ${String(issue.minimum)}.`;
  }
  if (issue.code === 'too_big' && issue.origin === 'number') {
    return `Au plus ${String(issue.maximum)}.`;
  }
  if (issue.code === 'too_big' && issue.origin === 'string') {
    return `Au plus ${String(issue.maximum)} caractères.`;
  }
  if (issue.code === 'invalid_type' && issue.expected === 'int') {
    return 'Un nombre entier est attendu.';
  }
  return issue.message;
}

const REQUIRED_NUMBERS = ['weeklyMaxHours', 'dailyMaxHours', 'maxConsecutiveCourses'] as const;

/**
 * Convertit la saisie en corps de requête et la valide avec le schéma partagé (le même que
 * l'API). Heures dues vides → `null` (aucune) ; les autres nombres sont obligatoires.
 */
export function parseTeacherCategoryForm(form: TeacherCategoryForm): ParsedTeacherCategoryForm {
  const errors: TeacherCategoryFormErrors = {};

  const dueHours = toNumber(form.dueHours);
  if (dueHours !== null && Number.isNaN(dueHours)) errors.dueHours = 'Un nombre est attendu.';

  const numbers: Partial<Record<(typeof REQUIRED_NUMBERS)[number], number>> = {};
  for (const field of REQUIRED_NUMBERS) {
    const value = toNumber(form[field]);
    if (value === null) errors[field] = 'Indiquez un nombre.';
    else if (Number.isNaN(value)) errors[field] = 'Un nombre est attendu.';
    else numbers[field] = value;
  }

  const parsed = teacherCategoryInputSchema.safeParse({
    name: form.name,
    dueHours,
    weeklyMaxHours: numbers.weeklyMaxHours,
    dailyMaxHours: numbers.dailyMaxHours,
    maxConsecutiveCourses: numbers.maxConsecutiveCourses,
    groupDays: form.groupDays,
  });

  if (parsed.success && Object.keys(errors).length === 0) {
    return { ok: true, input: parsed.data };
  }

  // Les champs vides ou illisibles gardent le message posé plus haut.
  for (const issue of parsed.error?.issues ?? []) {
    const field = issue.path[0];
    if (typeof field !== 'string' || !(field in form)) continue;
    const key = field as TeacherCategoryField;
    errors[key] ??= issueMessage(issue);
  }
  return { ok: false, errors };
}
