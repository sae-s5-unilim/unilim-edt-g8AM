import { BadRequestException } from '@nestjs/common';

/**
 * Lecture d'un export CSV du prévisionnel : découpage des lignes, et correspondance de ses
 * semaines, matières, publics et enseignants avec ceux de l'année. Tout est pur ; les écritures en
 * base sont dans `ProvisionalCsvImportService`.
 *
 * Colonnes attendues (les trois premières et les suivantes sont ignorées sauf indication) :
 * nom, prénom, -, année (promotion), semaine, matière, heures CM, heures TD, heures TP, groupe.
 */

export type CsvCourseType = 'CM' | 'TD' | 'TP';

/** Une ligne du fichier, colonnes déjà rognées. */
export interface CsvRow {
  lastName: string | undefined;
  firstName: string | undefined;
  year: string | undefined;
  week: string | undefined;
  subject: string | undefined;
  cmHours: string | undefined;
  tdHours: string | undefined;
  tpHours: string | undefined;
  group: string | undefined;
}

/** Correspondances entre ce qu'écrit le fichier et les identifiants de l'année. */
export interface AudienceLookup {
  /** Numéro de promotion dans le fichier (rang 1, 2…) ou identifiant → identifiant. */
  promotions: Map<number, number>;
  /** « G1 », « 1 », « 1_G1 », « 1_1 » → identifiant du groupe. */
  groups: Map<string, number>;
  /** « G1A », « 1A »… → identifiant du sous-groupe. */
  subgroups: Map<string, number>;
}

/** Un créneau prévisionnel à créer depuis une ligne du fichier. */
export interface CsvSlot {
  weekId: number;
  teachingId: number;
  courseType: CsvCourseType;
  durationMinutes: number;
  promotionId?: number;
  groupId?: number;
  subgroupId?: number;
  teacherId?: number;
}

/**
 * Lignes du fichier, sans l'en-tête ni les lignes vides. Le point-virgule sert de délimiteur s'il
 * est présent dans l'en-tête, la tabulation sinon. Les lignes de moins de dix colonnes sont écartées.
 */
export function readCsvRows(csvContent: string): CsvRow[] {
  // Les lignes ne sont pas rognées avant le découpage : la tabulation compte comme un espace pour
  // `trim()`, et une ligne tabulée qui commence par des colonnes vides perdrait ces colonnes.
  const lines = csvContent.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length <= 1) {
    throw new BadRequestException('Le fichier est vide ou ne contient que l’en-tête.');
  }
  const delimiter = lines[0]?.includes(';') ? ';' : '\t';
  return lines
    .slice(1)
    .map((line) => line.split(delimiter).map((column) => column.trim()))
    .filter((columns) => columns.length >= 10)
    .map(([lastName, firstName, , year, week, subject, cmHours, tdHours, tpHours, group]) => ({
      lastName,
      firstName,
      year,
      week,
      subject,
      cmHours,
      tdHours,
      tpHours,
      group,
    }));
}

/** « 1,5 » → 1.5 ; une cellule vide ou illisible vaut 0. */
export const parseHours = (value: string | undefined): number =>
  Number.parseFloat((value ?? '0').replace(',', '.')) || 0;

/**
 * Code d'une matière tiré de son intitulé : « R1.08 Programmation » → « R1.08 », « SAÉ 1.01 » →
 * « S1.01 », tout ce qui contient « Portfolio » → « PORTFOLIO ».
 */
export function extractTeachingCode(rawText: string | null | undefined): string {
  if (!rawText) return '';
  const text = rawText.trim().toUpperCase();
  if (text.includes('PORTFOLIO')) return 'PORTFOLIO';

  // Normalise SAÉ / SAE au début
  const normalized = text.replace(/^SA[EÉ]\s*/i, 'S');

  // Capture le code complet : R1.08B, S5A.01, P1.01, R3.10B, etc.
  const match = normalized.match(/^([A-Z0-9]+(\.[A-Z0-9]+)?)/);
  if (match?.[1]) {
    return match[1];
  }
  return normalized.split(/\s+/)[0] ?? '';
}

/** Correspondances par intitulé et par code, avec ou sans point ni lettre finale. */
export function buildTeachingLookup(
  teachings: Array<{ id: number; title: string }>,
): Map<string, number> {
  const lookup = new Map<string, number>();
  for (const teaching of teachings) {
    if (!teaching.title) continue;
    lookup.set(teaching.title.trim().toUpperCase(), teaching.id);
    const code = extractTeachingCode(teaching.title);
    if (code) {
      lookup.set(code, teaching.id);
      lookup.set(code.replace('.', ''), teaching.id);
      // Exemple : si en base c'est "R1.08", matcher aussi "R1.08B"
      lookup.set(code.replace(/[A-Z]$/, ''), teaching.id);
    }
  }
  return lookup;
}

/** Code de la matière d'une ligne, et l'enseignement qui lui correspond s'il existe. */
export function findTeaching(
  lookup: Map<string, number>,
  subject: string,
): { code: string; teachingId: number | undefined } {
  const code = extractTeachingCode(subject);
  const codeWithoutSuffix = code.replace(/[A-B]$/, '');
  return { code, teachingId: lookup.get(code) ?? lookup.get(codeWithoutSuffix) };
}

/** Semaines par numéro (12) et par nom (« S12 »). */
export function buildWeekLookup(
  weeks: Array<{ id: number; number: number; name: string }>,
): Map<number | string, number> {
  const lookup = new Map<number | string, number>();
  for (const week of weeks) {
    if (week.number != null) {
      lookup.set(Number(week.number), week.id);
    }
    if (week.name) {
      lookup.set(String(week.name).trim().toUpperCase(), week.id);
    }
  }
  return lookup;
}

const normalizeName = (name: string | null | undefined): string =>
  String(name ?? '')
    .trim()
    .toUpperCase();

/** Ajoute les clés d'un sous-groupe : « G1A », « 1A », et le nom du groupe accolé s'il manque. */
function addSubgroupKeys(
  subgroups: Map<string, number>,
  groupName: string,
  subgroup: { id: number; name: string },
): void {
  const name = normalizeName(subgroup.name);
  if (!name) return;
  subgroups.set(name, subgroup.id);
  subgroups.set(name.replace(/^G/, ''), subgroup.id);
  // Si le sous-groupe est juste "A" ou "B", créer la combinaison avec le parent
  const combined = name.startsWith(groupName) ? name : `${groupName}${name}`;
  subgroups.set(combined, subgroup.id);
  subgroups.set(combined.replace(/^G/, ''), subgroup.id);
}

/** Ajoute les clés d'un groupe (« G1 », « 1 », préfixées ou non du rang de la promotion). */
function addGroupKeys(
  lookup: AudienceLookup,
  rank: number,
  group: { id: number; name: string; subgroups: Array<{ id: number; name: string }> },
): void {
  const name = normalizeName(group.name);
  if (!name) return;
  lookup.groups.set(name, group.id);
  lookup.groups.set(`${rank}_${name}`, group.id);
  // Numéro seul si le nom est "G1", "GROUPE 1", etc.
  const digits = name.replace(/\D/g, '');
  if (digits) {
    lookup.groups.set(digits, group.id);
    lookup.groups.set(`${rank}_${digits}`, group.id);
  }
  for (const subgroup of group.subgroups) {
    addSubgroupKeys(lookup.subgroups, name, subgroup);
  }
}

export function buildAudienceLookup(
  promotions: Array<{
    id: number;
    groups: Array<{ id: number; name: string; subgroups: Array<{ id: number; name: string }> }>;
  }>,
): AudienceLookup {
  const lookup: AudienceLookup = { promotions: new Map(), groups: new Map(), subgroups: new Map() };
  promotions.forEach((promotion, index) => {
    const rank = index + 1;
    lookup.promotions.set(rank, promotion.id);
    lookup.promotions.set(promotion.id, promotion.id);
    for (const group of promotion.groups) {
      addGroupKeys(lookup, rank, group);
    }
  });
  return lookup;
}

/** Enseignants par « nom_prénom » et par nom seul, en minuscules. */
export function buildTeacherLookup(
  teachers: Array<{ id: number; userId: number }>,
  users: Array<{ id: number; firstName: string | null; lastName: string | null }>,
): Map<string, number> {
  const names = new Map<number, { firstName: string; lastName: string }>();
  for (const user of users) {
    names.set(user.id, {
      firstName: user.firstName ? String(user.firstName).trim().toLowerCase() : '',
      lastName: user.lastName ? String(user.lastName).trim().toLowerCase() : '',
    });
  }
  const lookup = new Map<string, number>();
  for (const teacher of teachers) {
    const user = names.get(teacher.userId);
    if (!user) continue;
    lookup.set(`${user.lastName}_${user.firstName}`, teacher.id);
    if (user.lastName) {
      lookup.set(user.lastName, teacher.id);
    }
  }
  return lookup;
}

/** Enseignant d'une ligne, par « nom_prénom ». */
export function findTeacher(lookup: Map<string, number>, row: CsvRow): number | undefined {
  return lookup.get(`${row.lastName?.toLowerCase()}_${row.firstName?.toLowerCase()}`);
}

/** Type et durée d'une ligne : CM s'il y a des heures de CM, sinon TP, sinon TD. */
export function courseOf(row: CsvRow): { courseType: CsvCourseType; durationMinutes: number } {
  const cm = parseHours(row.cmHours);
  const tp = parseHours(row.tpHours);
  if (cm > 0) return { courseType: 'CM', durationMinutes: Math.round(cm * 60) };
  if (tp > 0) return { courseType: 'TP', durationMinutes: Math.round(tp * 60) };
  return { courseType: 'TD', durationMinutes: Math.round(parseHours(row.tdHours) * 60) };
}

/** Partie d'un groupe de TD : 1 → A, 2 → B. */
const TP_LETTERS: Record<string, string> = { '1': 'A', '2': 'B' };

/** Groupe désigné par un chiffre de TD, sous ses différentes écritures. */
const groupOf = (lookup: AudienceLookup, digit: string, year: number): number | undefined =>
  lookup.groups.get(`G${digit}`) ??
  lookup.groups.get(digit) ??
  lookup.groups.get(`${year}_${digit}`);

/**
 * Public d'une ligne, d'après sa colonne groupe (un nombre) :
 * - 0, ou un CM : la promotion entière ;
 * - trois chiffres, ou un TP : le sous-groupe (« 121 » → promotion 1, groupe 2, partie A), ou à
 *   défaut son groupe ;
 * - deux chiffres : le groupe (« 12 » → groupe 2) ;
 * - un chiffre : le groupe de ce numéro.
 * Faute de correspondance, la promotion entière, pour ne pas enfreindre la contrainte de la base.
 */
export function audienceOf(
  lookup: AudienceLookup,
  year: number,
  group: number,
  courseType: CsvCourseType,
): { promotionId?: number; groupId?: number; subgroupId?: number } {
  if (group === 0 || courseType === 'CM') {
    return { promotionId: lookup.promotions.get(year) };
  }

  const code = group.toString();
  let audience: { groupId?: number; subgroupId?: number } = {};
  if (code.length >= 3 || courseType === 'TP') {
    const tdDigit = code.length >= 2 ? code.charAt(1) : code.charAt(0);
    const tpDigit = code.length >= 3 ? code.charAt(2) : '1';
    const tpLetter = TP_LETTERS[tpDigit] ?? tpDigit;
    const subgroupId = lookup.subgroups.get(`G${tdDigit}${tpLetter}`);
    // Si sous-groupe non trouvé, on remonte au groupe TD
    audience = subgroupId ? { subgroupId } : { groupId: groupOf(lookup, tdDigit, year) };
  } else if (code.length === 2) {
    audience = { groupId: groupOf(lookup, code.charAt(1), year) ?? lookup.groups.get(code) };
  } else if (code !== '0') {
    audience = { groupId: groupOf(lookup, code, year) };
  }

  if (!audience.subgroupId && !audience.groupId) {
    return { promotionId: lookup.promotions.get(year) };
  }
  return audience;
}

/** Heures d'une matière absente de l'année, cumulées sur tout le fichier. */
export interface MissingTeaching {
  rawName: string;
  cm: number;
  td: number;
  tp: number;
}

/** Matières du fichier inconnues de l'année, par code, avec le total de leurs heures. */
export function missingTeachings(
  rows: CsvRow[],
  teachings: Map<string, number>,
): Map<string, MissingTeaching> {
  const missing = new Map<string, MissingTeaching>();
  for (const row of rows) {
    if (!row.year || !row.week || !row.group || !row.subject) continue;
    const { code, teachingId } = findTeaching(teachings, row.subject);
    if (teachingId) continue;
    const totals = missing.get(code) ?? { rawName: row.subject, cm: 0, td: 0, tp: 0 };
    totals.cm += parseHours(row.cmHours);
    totals.td += parseHours(row.tdHours);
    totals.tp += parseHours(row.tpHours);
    missing.set(code, totals);
  }
  return missing;
}

/**
 * Codes Apogée provisoires (« XXX_ » + le code du fichier), uniques dans l'année. La colonne tient
 * sur 10 caractères : un code tronqué qui se répète reçoit un numéro.
 */
export function temporaryApogeeCodes(alreadyUsed: Iterable<string>): (code: string) => string {
  const used = new Set(alreadyUsed);
  return (code) => {
    let candidate = `XXX_${code}`.slice(0, 10);
    let n = 1;
    while (used.has(candidate)) {
      const suffix = String(n);
      candidate = `XXX_${code}`.slice(0, 10 - suffix.length) + suffix;
      n++;
    }
    used.add(candidate);
    return candidate;
  };
}
