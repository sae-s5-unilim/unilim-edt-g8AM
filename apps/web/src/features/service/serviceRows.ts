import type { TeacherCategoryRef, TeacherYearService } from '@unilim-edt/shared';

/** Nom de la catégorie de personnel, « Non définie » sans catégorie. */
export const categoryLabel = (category: Pick<TeacherCategoryRef, 'name'> | null): string =>
  category?.name ?? 'Non définie';

/** Catégories présentes dans le service de l'année, pour le filtre, par nom. */
export function categoryFilterOptions(
  teachers: Pick<TeacherYearService, 'category'>[],
): { id: number; name: string }[] {
  const byId = new Map<number, string>();
  for (const { category } of teachers) if (category) byId.set(category.id, category.name);
  return [...byId.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

/**
 * Code court d'une ressource (« R1.01 », « S1.01 » pour une SAÉ), comme dans l'EDT et le seed
 * (`codeOfTeaching`) : le premier mot de l'intitulé.
 */
export function teachingCode(title: string): string {
  const trimmed = title.trim();
  const sae = /^SA[ÉEé]\s*(\d)\.(\d{2}[A-Za-z]?)/.exec(trimmed);
  if (sae) return `S${sae[1]}.${sae[2]}`;
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

/** Heures en français : 12 -> « 12 », 4.5 -> « 4,5 ». */
export const formatHours = (hours: number): string =>
  hours.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** Part du service dû déjà faite, en pourcentage ; `null` sans service dû. */
export function progressPercent(teacher: TeacherYearService): number | null {
  if (teacher.dueHours === null || teacher.dueHours === 0) return null;
  return Math.round((teacher.serviceEquivalentTd / teacher.dueHours) * 100);
}

export type SortKey = 'name' | 'due' | 'CM' | 'TD' | 'TP' | 'equivalentTd' | 'progress' | 'extra';

const sortValue = (teacher: TeacherYearService, key: SortKey): number | string => {
  switch (key) {
    case 'name':
      return `${teacher.lastName} ${teacher.firstName}`;
    case 'due':
      return teacher.dueHours ?? -1;
    case 'CM':
    case 'TD':
      return teacher.hours[key];
    case 'TP':
      // La SAÉ est rangée avec le TP dans le tableau.
      return teacher.hours.TP + teacher.hours.SAE;
    case 'equivalentTd':
      return teacher.hours.equivalentTd;
    case 'progress':
      return progressPercent(teacher) ?? -1;
    case 'extra':
      return teacher.extraHours ?? -1;
  }
};

export interface ServiceFilters {
  query: string;
  /** Identifiant de la catégorie ; vide : toutes. */
  categoryId: number | '';
}

/** Enseignants filtrés (nom, trigramme, catégorie) puis triés. */
export function visibleTeachers(
  teachers: TeacherYearService[],
  filters: ServiceFilters,
  sort: { key: SortKey; direction: 1 | -1 },
): TeacherYearService[] {
  const query = filters.query.trim().toLocaleLowerCase('fr');
  return teachers
    .filter((teacher) => filters.categoryId === '' || teacher.category?.id === filters.categoryId)
    .filter(
      (teacher) =>
        query === '' ||
        `${teacher.firstName} ${teacher.lastName} ${teacher.acronym}`
          .toLocaleLowerCase('fr')
          .includes(query),
    )
    .sort((a, b) => {
      const va = sortValue(a, sort.key);
      const vb = sortValue(b, sort.key);
      const order =
        typeof va === 'string' && typeof vb === 'string'
          ? va.localeCompare(vb, 'fr')
          : Number(va) - Number(vb);
      return order * sort.direction;
    });
}

/** Totaux des indicateurs en haut de page, sur les enseignants affichés. */
export function serviceTotals(teachers: TeacherYearService[]): {
  equivalentTd: number;
  due: number;
  extra: number;
  overCount: number;
} {
  const round = (n: number): number => Math.round(n * 10) / 10;
  return {
    equivalentTd: round(teachers.reduce((sum, t) => sum + t.serviceEquivalentTd, 0)),
    due: round(teachers.reduce((sum, t) => sum + (t.dueHours ?? 0), 0)),
    extra: round(teachers.reduce((sum, t) => sum + (t.extraHours ?? 0), 0)),
    overCount: teachers.filter((t) => (t.extraHours ?? 0) > 0).length,
  };
}

export interface WeekRow {
  weekId: number;
  weekNumber: number;
  weekName: string;
  equivalentTd: number;
  /** Équivalent TD cumulé depuis le début de l'année, cette semaine comprise. */
  cumulative: number;
  teachings: { teachingId: number; equivalentTd: number }[];
  /** Vrai la semaine où le cumul dépasse le service dû pour la première fois. */
  crossesDue: boolean;
}

/**
 * Les semaines de l'année pour un enseignant, dans l'ordre, avec le cumul. Une semaine sans cours
 * reste dans la liste (à 0 h) : le graphique montre toute l'année.
 */
export function weekRows(
  teacher: TeacherYearService,
  yearWeeks: { weekId: number; weekNumber: number; weekName: string }[],
): WeekRow[] {
  const byWeek = new Map(teacher.weeks.map((week) => [week.weekId, week]));
  let cumulative = 0;
  let crossed = false;
  return [...yearWeeks]
    .sort((a, b) => a.weekNumber - b.weekNumber)
    .map((week) => {
      const done = byWeek.get(week.weekId);
      const equivalentTd = done?.hours.equivalentTd ?? 0;
      cumulative = Math.round((cumulative + equivalentTd) * 10) / 10;
      const crossesDue =
        !crossed &&
        teacher.dueHours !== null &&
        teacher.dueHours > 0 &&
        cumulative > teacher.dueHours;
      if (crossesDue) crossed = true;
      return { ...week, equivalentTd, cumulative, teachings: done?.teachings ?? [], crossesDue };
    });
}

/** Phrase du bandeau de détail : reste à faire, dépassement, ou pas de service dû. */
export function serviceSummary(teacher: TeacherYearService, rows: WeekRow[]): string {
  if (teacher.dueHours === null) {
    return `Pas de service dû : ${formatHours(teacher.serviceEquivalentTd)} h équivalent TD faites.`;
  }
  if ((teacher.extraHours ?? 0) > 0) {
    const week = rows.find((row) => row.crossesDue);
    return `Dépassement de ${formatHours(teacher.extraHours ?? 0)} h par rapport au service dû${
      week ? `, atteint en semaine ${week.weekNumber}` : ''
    } : heures complémentaires.`;
  }
  const left = Math.round((teacher.dueHours - teacher.serviceEquivalentTd) * 10) / 10;
  return `Dans le service dû : reste ${formatHours(left)} h équivalent TD.`;
}

/** Part d'une ressource dans tout le service de l'enseignant, en pourcentage. */
export const sharePercent = (teacher: TeacherYearService, equivalentTd: number): number =>
  teacher.serviceEquivalentTd > 0
    ? Math.round((equivalentTd / teacher.serviceEquivalentTd) * 100)
    : 0;

/** Numéros de semaine en plages : [2, 5, 6, 7] -> « 2, 5 à 7 ». */
export function weekRanges(numbers: number[]): string {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i];
    let end = start;
    while (sorted[i + 1] === end + 1) end = sorted[++i];
    parts.push(
      end - start >= 2 ? `${start} à ${end}` : end === start ? `${start}` : `${start}, ${end}`,
    );
  }
  return parts.join(', ');
}

export interface WeekReportRow {
  teacher: TeacherYearService;
  /** Ce que l'enseignant a fait cette semaine ; absent s'il n'a pas eu cours. */
  week: TeacherYearService['weeks'][number] | undefined;
  /** Équivalent TD cumulé à la fin de la semaine. */
  cumulative: number;
}

/**
 * Compte rendu d'une semaine : qui a eu cours (trié par heures décroissantes) et qui n'en a pas
 * eu. Le cumul porte sur tout le service, jusqu'à cette semaine comprise.
 */
export function weekReport(
  teachers: TeacherYearService[],
  weekNumber: number,
): { active: WeekReportRow[]; idle: TeacherYearService[] } {
  const rows = teachers.map((teacher) => ({
    teacher,
    week: teacher.weeks.find((w) => w.weekNumber === weekNumber),
    cumulative:
      Math.round(
        teacher.weeks
          .filter((w) => w.weekNumber <= weekNumber)
          .reduce((sum, w) => sum + w.hours.equivalentTd, 0) * 10,
      ) / 10,
  }));
  return {
    active: rows
      .filter((row) => row.week !== undefined)
      .sort((a, b) => (b.week?.hours.equivalentTd ?? 0) - (a.week?.hours.equivalentTd ?? 0)),
    idle: rows.filter((row) => row.week === undefined).map((row) => row.teacher),
  };
}

/** Semaines de l'année où au moins un des enseignants a eu cours. */
export const busyWeekNumbers = (teachers: TeacherYearService[]): number[] =>
  [...new Set(teachers.flatMap((t) => t.weeks.map((w) => w.weekNumber)))].sort((a, b) => a - b);

/** Teinte d'une case de la vue d'ensemble, de 0 (rien) à 4 (12 h et plus). */
export const heatLevel = (equivalentTd: number): 0 | 1 | 2 | 3 | 4 =>
  equivalentTd === 0 ? 0 : equivalentTd < 4 ? 1 : equivalentTd < 8 ? 2 : equivalentTd < 12 ? 3 : 4;

export interface TeachingOption {
  teachingId: number;
  title: string;
  code: string;
}

/**
 * Ressources de l'année pour le filtre, groupées par promotion (« Sans cours placé » quand aucune
 * n'est connue), triées par code.
 */
export function teachingOptions(
  teachers: TeacherYearService[],
): { promotion: string; options: TeachingOption[] }[] {
  const byId = new Map<number, { title: string; promotions: Set<string> }>();
  for (const teacher of teachers) {
    for (const t of teacher.teachings) {
      const entry = byId.get(t.teachingId) ?? { title: t.title, promotions: new Set<string>() };
      t.promotions.forEach((p) => entry.promotions.add(p));
      byId.set(t.teachingId, entry);
    }
  }
  const groups = new Map<string, TeachingOption[]>();
  for (const [teachingId, { title, promotions }] of byId) {
    const promotion =
      [...promotions].sort((a, b) => a.localeCompare(b, 'fr'))[0] ?? 'Sans cours placé';
    groups.set(promotion, [
      ...(groups.get(promotion) ?? []),
      { teachingId, title, code: teachingCode(title) },
    ]);
  }
  return [...groups]
    .sort(([a], [b]) =>
      a === 'Sans cours placé' ? 1 : b === 'Sans cours placé' ? -1 : a.localeCompare(b, 'fr'),
    )
    .map(([promotion, options]) => ({
      promotion,
      options: options.sort((a, b) => a.code.localeCompare(b.code, 'fr', { numeric: true })),
    }));
}
