/** Enseignant proposé dans la fenêtre d'ajout d'un créneau. */
export interface TeacherOption {
  id: number;
  name: string;
  /** Initiales (acronyme) : cherchables, comme le nom. */
  code?: string | null;
}

/** Minuscules et sans accents : « Théron » se trouve en tapant « theron ». */
const normalize = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Enseignants dont le nom ou les initiales contiennent tous les mots saisis, dans n'importe quel
 * ordre (« berjon anne » trouve Anne Berjon). Sans saisie, tout reste.
 */
export function filterTeacherOptions<T extends TeacherOption>(options: T[], query: string): T[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return options;

  return options.filter((option) => {
    const haystack = normalize(`${option.name} ${option.code ?? ''}`);
    return terms.every((term) => haystack.includes(term));
  });
}

/** Nombre d'enseignants récents proposés en pastilles. */
export const RECENT_TEACHERS_MAX = 3;

/**
 * Derniers enseignants choisis, du plus récent au plus ancien, sans doublon : ceux du créneau
 * qui vient d'être ajouté passent devant.
 */
export function pushRecentTeachers(
  recent: number[],
  chosen: number[],
  max = RECENT_TEACHERS_MAX,
): number[] {
  const fresh = [...new Set(chosen)];
  return [...fresh, ...recent.filter((id) => !fresh.includes(id))].slice(0, max);
}
