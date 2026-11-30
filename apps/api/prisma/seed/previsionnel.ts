/**
 * Conversion d'un prévisionnel au format CSV (une ligne par enseignant, semaine, ressource et
 * public) en fichiers du jeu de démo. Logique pure : la lecture et l'écriture des fichiers sont
 * dans `convertir-previsionnel.ts`.
 *
 * Colonnes du CSV : nom;prenom;Categorie;annee;semaine;matiere;hcours;hTD;hTP;groupe
 *
 * - une seule des trois colonnes d'heures est non nulle par ligne ;
 * - `groupe` désigne le public : `0` la promotion, `11` un groupe de TD (année 1, groupe 1),
 *   `111` un groupe de TP (année 1, groupe 1, sous-groupe 1) ;
 * - un « enseignant » dont le prénom est identique au nom (`G1`, `G1A`, `X`, `Z`…) n'est pas une
 *   personne : c'est un cours sans enseignant.
 */

import { lettersOnly, suggestAcronym } from '@unilim-edt/shared';

export type CourseType = 'CM' | 'TD' | 'TP';

export interface Row {
  nom: string;
  prenom: string;
  categorie: string;
  annee: number;
  semaine: number;
  matiere: string;
  heures: Record<CourseType, number>;
  groupe: string;
}

export interface PromotionRef {
  name: string;
  groups: { name: string; subgroups: { name: string }[] }[];
}

export interface TeachingRef {
  year: string;
  period: number | null;
  /** Enseignement sans période sur toute l'année de cette promotion (« BUT1 »). */
  promotion?: string;
  apogeeCode: string;
  title: string;
  cm: [number, number | null];
  td: [number, number | null];
  tp: [number, number | null];
}

export interface UserRef {
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  acronym: string;
  role: string;
}

/** Catégories de personnel créées par la migration, telles que le seed les attribue. */
export type TeacherCategoryName = 'Enseignant' | 'Enseignant-chercheur' | 'Vacataire';
export type TeachingRoomsRef = Record<string, Partial<Record<CourseType, string[]>>>;

export type Slot = [number, string, string, CourseType, number, string[]];

// ---------------------------------------------------------------------------
// Lecture du CSV
// ---------------------------------------------------------------------------

const COLUMNS = [
  'nom',
  'prenom',
  'Categorie',
  'annee',
  'semaine',
  'matiere',
  'hcours',
  'hTD',
  'hTP',
  'groupe',
];

/** « 1,5 » -> 1.5 ; une cellule vide vaut 0. */
const toHours = (cell: string, line: number): number => {
  const value = Number(cell.trim().replace(',', '.') || '0');
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Ligne ${line} : heures illisibles « ${cell} ».`);
  }
  return value;
};

const toInt = (cell: string, what: string, line: number): number => {
  const value = Number(cell.trim());
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`Ligne ${line} : ${what} illisible « ${cell} ».`);
  }
  return value;
};

export function parseCsv(text: string): Row[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '');
  const header = (lines.shift() ?? '').split(';').map((cell) => cell.trim());
  if (header.join(';') !== COLUMNS.join(';')) {
    throw new Error(
      `En-tête inattendu : « ${header.join(';')} » (attendu : ${COLUMNS.join(';')}).`,
    );
  }

  return lines.map((line, index): Row => {
    const n = index + 2;
    const cells = line.split(';');
    if (cells.length !== COLUMNS.length) {
      throw new Error(`Ligne ${n} : ${cells.length} colonnes au lieu de ${COLUMNS.length}.`);
    }
    const [nom, prenom, categorie, annee, semaine, matiere, cm, td, tp, groupe] = cells as [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    const heures = { CM: toHours(cm, n), TD: toHours(td, n), TP: toHours(tp, n) };
    const filled = Object.values(heures).filter((h) => h > 0).length;
    if (filled !== 1) {
      throw new Error(`Ligne ${n} : une seule colonne d'heures doit être non nulle (${filled}).`);
    }
    return {
      nom: nom.trim(),
      prenom: prenom.trim(),
      categorie: categorie.trim(),
      annee: toInt(annee, 'année', n),
      semaine: toInt(semaine, 'semaine', n),
      matiere: matiere.trim(),
      heures,
      groupe: groupe.trim(),
    };
  });
}

/** Le type de cours d'une ligne : celui dont la colonne d'heures est renseignée. */
export const typeOf = (row: Row): CourseType =>
  (Object.keys(row.heures) as CourseType[]).find((type) => row.heures[type] > 0)!;

/** « G1 G1 », « X X » : un public ou un joker, pas une personne. */
export const isPlaceholderTeacher = (row: Pick<Row, 'nom' | 'prenom'>): boolean =>
  row.nom.toLowerCase() === row.prenom.toLowerCase();

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

/**
 * `0` -> « BUT1 » ; `11` -> « BUT1/G1 » ; `111` -> « BUT1/G1/G1A ».
 * Les rangs s'appliquent à l'ordre des promotions du jeu de démo : le groupe 2 de BUT2 est le
 * deuxième groupe de BUT2 (« G5 »), pas « G2 ».
 */
export function audienceOf(annee: number, groupe: string, promotions: PromotionRef[]): string {
  const promotion = promotions.find((p) => p.name === `BUT${annee}`);
  if (!promotion) throw new Error(`Promotion BUT${annee} introuvable.`);
  if (groupe === '0') return promotion.name;

  if (!new RegExp(`^${annee}[1-9][1-9]?$`).test(groupe)) {
    throw new Error(`Groupe « ${groupe} » incohérent avec l'année ${annee}.`);
  }
  const group = promotion.groups[Number(groupe[1]) - 1];
  if (!group) throw new Error(`Groupe « ${groupe} » : ${promotion.name} n'a pas ce groupe.`);
  if (groupe.length === 2) return `${promotion.name}/${group.name}`;

  const subgroup = group.subgroups[Number(groupe[2]) - 1];
  if (!subgroup) throw new Error(`Groupe « ${groupe} » : ${group.name} n'a pas ce sous-groupe.`);
  return `${promotion.name}/${group.name}/${subgroup.name}`;
}

// ---------------------------------------------------------------------------
// Découpage des heures en créneaux
// ---------------------------------------------------------------------------

const CHUNK_MINUTES: Record<CourseType, number> = { CM: 90, TD: 120, TP: 120 };
const MIN_PART_MINUTES = 60;

/**
 * Heures d'une semaine -> durées de créneaux, en minutes (toujours des multiples de 30).
 * Un CM se découpe en séances d'1 h 30, un TD ou un TP en séances de 2 h. Un reste de moins
 * d'une heure s'ajoute à la dernière séance plutôt que de former un créneau minuscule.
 * Le CSV ne dit pas comment les heures se répartissent : c'est une hypothèse de découpage.
 */
export function splitMinutes(hours: number, type: CourseType): number[] {
  const total = Math.round(hours * 60);
  if (total <= 0 || total % 30 !== 0) {
    throw new Error(`Durée de ${hours} h : pas un multiple de 30 minutes.`);
  }
  const chunk = CHUNK_MINUTES[type];
  if (total <= chunk) return [total];

  const full = Math.floor(total / chunk);
  const rest = total - full * chunk;
  const parts = Array<number>(full).fill(chunk);
  if (rest >= MIN_PART_MINUTES) parts.push(rest);
  else if (rest > 0) parts[parts.length - 1]! += rest;
  return parts;
}

// ---------------------------------------------------------------------------
// Trigrammes
// ---------------------------------------------------------------------------

/** Même personne, malgré les accents, la casse et les tirets. */
export const personKey = (lastName: string, firstName: string): string =>
  `${lettersOnly(lastName)}|${lettersOnly(firstName)}`;

/**
 * Initiale du prénom + initiale du nom (« Nicolas Mérillou » -> NM), puis les lettres suivantes
 * du nom en cas de doublon, puis celles du prénom. Trois lettres au plus ; `taken` est mis à
 * jour. Déterministe : le résultat dépend de l'ordre dans lequel on appelle.
 */
export function makeAcronym(lastName: string, firstName: string, taken: Set<string>): string {
  const acronym = suggestAcronym(firstName, lastName, taken);
  if (!acronym) throw new Error(`Aucun trigramme libre pour ${firstName} ${lastName}.`);
  taken.add(acronym);
  return acronym;
}

// ---------------------------------------------------------------------------
// Enseignements
// ---------------------------------------------------------------------------

/** Code court d'un enseignement du référentiel, tel qu'écrit dans le CSV (« SAÉ 1.01 » -> S1.01). */
export function codeOfTeaching(teaching: Pick<TeachingRef, 'title' | 'period'>): string {
  const title = teaching.title.trim();
  const sae = /^SA[ÉEé]\s*(\d)\.(\d{2}[A-Za-z]?)/.exec(title);
  if (sae) return `S${sae[1]}.${sae[2]}`;
  if (/^portfolio/i.test(title) && teaching.period) {
    const parcours = teaching.period >= 5 ? 'A' : '';
    return `P${teaching.period}${parcours}.01`;
  }
  return title.split(/\s+/)[0]!;
}

export type TeachingMatch =
  | { kind: 'exact' | 'parcours'; base: TeachingRef }
  | { kind: 'variante'; base: TeachingRef; letter: string }
  | { kind: 'nouveau' };

/**
 * Rattache un code du CSV au référentiel :
 * 1. même code ;
 * 2. même code sans la lettre de parcours (« R5A.08 » -> « R5.08 ») ;
 * 3. même code sans la lettre de variante (« R1.08B » -> « R1.08 ») : c'est alors une variante,
 *    un enseignement à part qui reprend le titre et les salles de la base ;
 * sinon, l'enseignement n'existe pas dans le référentiel.
 */
export function matchTeaching(code: string, byCode: Map<string, TeachingRef>): TeachingMatch {
  const exact = byCode.get(code);
  if (exact) return { kind: 'exact', base: exact };

  const withoutParcours = code.replace(/^([RSP]\d)A(\.)/, '$1$2');
  const parcours = byCode.get(withoutParcours);
  if (parcours) return { kind: 'parcours', base: parcours };

  const variant = /^(.+\d)([A-Z])$/.exec(withoutParcours);
  const base = variant ? byCode.get(variant[1]!) : undefined;
  if (variant && base) return { kind: 'variante', base, letter: variant[2]! };

  return { kind: 'nouveau' };
}

const periodOf = (code: string): number | null => {
  const digit = /^[RSP](\d)/.exec(code)?.[1];
  return digit ? Number(digit) : null;
};

// ---------------------------------------------------------------------------
// Conversion
// ---------------------------------------------------------------------------

const CATEGORY_OF_SOURCE: Record<string, TeacherCategoryName> = {
  Vacataire: 'Vacataire',
  Superieur: 'Enseignant-chercheur',
  Secondaire: 'Enseignant',
};

export interface Input {
  rows: Row[];
  year: string;
  weekCount: number;
  promotions: PromotionRef[];
  /** Comptes de l'ancien jeu de démo : les comptes de service et les trigrammes à conserver. */
  users: UserRef[];
  teachings: TeachingRef[];
  teachingRooms: TeachingRoomsRef;
  serviceAccounts: string[];
}

export interface Output {
  years: unknown[];
  users: UserRef[];
  teachers: Record<string, { acronym: string; category: TeacherCategoryName }[]>;
  teachings: TeachingRef[];
  teachingRooms: TeachingRoomsRef;
  slots: { year: string; slots: Slot[] };
  report: string[];
}

const max = (values: Iterable<number>): number => Math.max(0, ...values);

export function convert(input: Input): Output {
  const { rows, year, promotions } = input;
  const report: string[] = [];

  // --- Enseignants -----------------------------------------------------------------------
  const people = new Map<string, { row: Row; known?: UserRef }>();
  const placeholders = new Set<string>();
  for (const row of rows) {
    if (isPlaceholderTeacher(row)) {
      placeholders.add(row.nom);
      continue;
    }
    const key = personKey(row.nom, row.prenom);
    if (!people.has(key)) people.set(key, { row });
  }

  const knownByName = new Map(input.users.map((u) => [personKey(u.lastName, u.firstName), u]));
  const service = input.users.filter((u) => input.serviceAccounts.includes(u.username));
  const taken = new Set(service.map((u) => u.acronym));
  for (const [key, person] of people) {
    const known = knownByName.get(key);
    if (known && !input.serviceAccounts.includes(known.username)) {
      person.known = known;
      taken.add(known.acronym);
    }
  }

  const acronymOf = new Map<string, string>();
  const teacherUsers: UserRef[] = [];
  const ordered = [...people.entries()].sort(([, a], [, b]) =>
    `${a.row.nom} ${a.row.prenom}`.localeCompare(`${b.row.nom} ${b.row.prenom}`, 'fr'),
  );
  for (const [key, { row, known }] of ordered) {
    const acronym = known?.acronym ?? makeAcronym(row.nom, row.prenom, taken);
    const username = acronym.toLowerCase();
    acronymOf.set(key, acronym);
    teacherUsers.push(
      known ?? {
        username,
        email: `${username}@example.com`,
        firstName: row.prenom,
        lastName: row.nom,
        acronym,
        role: 'VIEWER',
      },
    );
  }

  const categoryOf = new Map<string, TeacherCategoryName>();
  for (const [key, { row }] of people) {
    const category = CATEGORY_OF_SOURCE[row.categorie];
    if (!category) throw new Error(`Catégorie inconnue « ${row.categorie} » (${row.nom}).`);
    categoryOf.set(key, category);
  }

  // --- Enseignements ---------------------------------------------------------------------
  const refByCode = new Map(input.teachings.map((t) => [codeOfTeaching(t), t]));
  const codes = [...new Set(rows.map((r) => r.matiere))].sort((a, b) => a.localeCompare(b, 'fr'));

  // Volume « par étudiant » d'un enseignement absent du référentiel : tous les CM, et pour les
  // TD et les TP, le total du public le plus chargé.
  const totals = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const type = typeOf(row);
    const byAudience = totals.get(`${row.matiere}|${type}`) ?? new Map<string, number>();
    const audience = type === 'CM' ? 'promotion' : `${row.annee}|${row.groupe}`;
    byAudience.set(audience, (byAudience.get(audience) ?? 0) + row.heures[type]);
    totals.set(`${row.matiere}|${type}`, byAudience);
  }
  const volume = (code: string, type: CourseType): [number, number | null] => {
    const byAudience = totals.get(`${code}|${type}`);
    const hours = byAudience
      ? type === 'CM'
        ? sum(byAudience.values())
        : max(byAudience.values())
      : 0;
    return [hours, null];
  };

  // Promotions visées par chaque code : un enseignement sans période qui n'en vise qu'une lui est
  // rattaché pour toute l'année.
  const promotionsOf = new Map<string, Set<string>>();
  for (const row of rows) {
    const promotion = audienceOf(row.annee, row.groupe, promotions).split('/')[0]!;
    promotionsOf.set(row.matiere, (promotionsOf.get(row.matiere) ?? new Set()).add(promotion));
  }
  const onlyPromotionOf = (code: string): string | undefined => {
    const names = [...(promotionsOf.get(code) ?? [])];
    return names.length === 1 ? names[0] : undefined;
  };

  const used = new Set<TeachingRef>();
  const teachings: TeachingRef[] = [];
  const teachingRooms: TeachingRoomsRef = {};
  const apogeeOf = new Map<string, string>();
  const counts = { exact: 0, parcours: 0, variante: 0, nouveau: 0 };

  for (const code of codes) {
    const match = matchTeaching(code, refByCode);
    counts[match.kind]++;

    if ((match.kind === 'exact' || match.kind === 'parcours') && !used.has(match.base)) {
      used.add(match.base);
      teachings.push({ ...match.base, year });
      apogeeOf.set(code, match.base.apogeeCode);
      const rooms = input.teachingRooms[match.base.apogeeCode];
      if (rooms) teachingRooms[match.base.apogeeCode] = rooms;
      continue;
    }

    // Variante, enseignement inconnu, ou base déjà prise par un autre code du CSV.
    const base = match.kind === 'nouveau' ? undefined : match.base;
    const suffix = match.kind === 'variante' ? ` (${match.letter})` : ` (${code})`;
    const period = base?.period ?? periodOf(code);
    const promotion = period === null ? onlyPromotionOf(code) : undefined;
    teachings.push({
      year,
      period,
      ...(promotion ? { promotion } : {}),
      apogeeCode: code,
      title: base ? `${base.title}${suffix}` : code,
      cm: volume(code, 'CM'),
      td: volume(code, 'TD'),
      tp: volume(code, 'TP'),
    });
    apogeeOf.set(code, code);
    const rooms = base && input.teachingRooms[base.apogeeCode];
    if (rooms) teachingRooms[code] = rooms;
  }
  report.push(
    `Enseignements : ${codes.length} (${counts.exact} au code exact, ${counts.parcours} rattachés ` +
      `sans la lettre de parcours, ${counts.variante} variantes, ${counts.nouveau} nouveaux).`,
  );

  // --- Créneaux --------------------------------------------------------------------------
  const slots: Slot[] = [];
  for (const row of rows) {
    const type = typeOf(row);
    const audience = audienceOf(row.annee, row.groupe, promotions);
    const key = personKey(row.nom, row.prenom);
    const teachers = isPlaceholderTeacher(row) ? [] : [acronymOf.get(key)!];
    for (const minutes of splitMinutes(row.heures[type], type)) {
      slots.push([row.semaine, apogeeOf.get(row.matiere)!, audience, type, minutes, teachers]);
    }
  }
  slots.sort(
    (a, b) =>
      a[0] - b[0] ||
      a[2].localeCompare(b[2]) ||
      a[1].localeCompare(b[1]) ||
      a[3].localeCompare(b[3]),
  );

  // --- Compte rendu ----------------------------------------------------------------------
  const categoryByAcronym = new Map(
    [...people.keys()].map((key) => [acronymOf.get(key)!, categoryOf.get(key)!]),
  );
  report.push(...diagnose(slots, promotions, categoryByAcronym));
  report.push(
    `Enseignants : ${teacherUsers.length} comptes (${teacherUsers.filter((u) => knownByName.has(personKey(u.lastName, u.firstName))).length} déjà connus, trigrammes conservés).`,
    `Cours sans enseignant : ${[...placeholders].sort((a, b) => a.localeCompare(b, 'fr')).join(', ')} (${rows.filter(isPlaceholderTeacher).length} lignes).`,
    `Créneaux : ${slots.length}.`,
  );

  return {
    years: [
      {
        key: year,
        name: year.replace(/-S$/, ''),
        periodicity: 'SEMESTER',
        periods: [1, 2, 3, 4, 5, 6],
        weeks: Array.from({ length: input.weekCount }, (_, i) => ({
          number: i + 1,
          name: `S${i + 1}`,
        })),
      },
    ],
    users: [...service, ...teacherUsers],
    teachers: {
      [year]: ordered.map(([key]) => ({
        acronym: acronymOf.get(key)!,
        category: categoryOf.get(key)!,
      })),
    },
    teachings,
    teachingRooms,
    slots: { year, slots },
    report,
  };
}

/** Amplitude utilisable par semaine pour un public : 5 jours, 8 h-12 h puis 13 h 30-19 h 30. */
export const WEEKLY_CAPACITY_HOURS = 50;
/**
 * Plafond hebdomadaire d'un enseignant selon sa catégorie : celui que la migration donne aux
 * catégories de départ (réglable ensuite dans les Configurations).
 */
export const WEEKLY_LIMIT_HOURS: Record<TeacherCategoryName, number> = {
  'Enseignant-chercheur': 15,
  Vacataire: 20,
  Enseignant: 35,
};

/**
 * Ce que le prévisionnel laisse au solveur : les semaines qu'aucun emploi du temps ne peut
 * satisfaire, quelle que soit la façon de placer les cours.
 */
export function diagnose(
  slots: Slot[],
  promotions: PromotionRef[],
  categories: Map<string, TeacherCategoryName>,
): string[] {
  const leaves = (audience: string): string[] => {
    const [promotion, group, subgroup] = audience.split('/');
    const p = promotions.find((item) => item.name === promotion)!;
    const groups = p.groups.filter((g) => !group || g.name === group);
    return groups.flatMap((g) =>
      g.subgroups.filter((s) => !subgroup || s.name === subgroup).map((s) => `${p.name}/${s.name}`),
    );
  };

  const byLeaf = new Map<string, number>();
  const byTeacher = new Map<string, number>();
  for (const [week, , audience, , minutes, teachers] of slots) {
    for (const leaf of leaves(audience)) {
      byLeaf.set(`${week}|${leaf}`, (byLeaf.get(`${week}|${leaf}`) ?? 0) + minutes / 60);
    }
    for (const teacher of teachers) {
      byTeacher.set(
        `${week}|${teacher}`,
        (byTeacher.get(`${week}|${teacher}`) ?? 0) + minutes / 60,
      );
    }
  }

  const overCapacity = [...byLeaf.entries()].filter(([, hours]) => hours > WEEKLY_CAPACITY_HOURS);
  const overLimit = [...byTeacher.entries()].filter(
    ([key, hours]) => hours > WEEKLY_LIMIT_HOURS[categories.get(key.split('|')[1]!)!],
  );
  return [
    `Semaines impossibles à placer : ${overCapacity.length} (sous-groupe, semaine) dépassent ` +
      `${WEEKLY_CAPACITY_HOURS} h, le maximum qui tient dans une semaine sans samedi.`,
    `Plafonds d'heures dépassés : ${overLimit.length} (enseignant, semaine) au-dessus du plafond ` +
      `de leur catégorie (${Object.entries(WEEKLY_LIMIT_HOURS)
        .map(([category, hours]) => `${category} ${hours} h`)
        .join(', ')}).`,
  ];
}

function sum(values: Iterable<number>): number {
  let total = 0;
  for (const value of values) total += value;
  return total;
}
