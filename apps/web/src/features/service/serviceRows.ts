import type { TeacherStatus, TeacherYearService } from '@unilim-edt/shared';

export const STATUS_LABELS: Record<TeacherStatus, string> = {
  STAFF: 'Poste',
  RESEARCHER: 'Chercheur',
  CONTRACTOR: 'Intervenant',
  OTHER: 'Autre',
};

export const statusLabel = (status: TeacherStatus | null): string =>
  status === null ? 'Non défini' : STATUS_LABELS[status];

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
  status: TeacherStatus | '';
}

/** Enseignants filtrés (nom, trigramme, statut) puis triés. */
export function visibleTeachers(
  teachers: TeacherYearService[],
  filters: ServiceFilters,
  sort: { key: SortKey; direction: 1 | -1 },
): TeacherYearService[] {
  const query = filters.query.trim().toLocaleLowerCase('fr');
  return teachers
    .filter((teacher) => filters.status === '' || teacher.status === filters.status)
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
