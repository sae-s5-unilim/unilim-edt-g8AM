import type { Teacher, TeacherStatus } from '@/types/models/teachers';

/** Libellés des statuts, comme dans les formulaires enseignant. */
const STATUS_LABELS: Record<TeacherStatus, string> = {
  RESEARCHER: 'Chercheur',
  CONTRACTOR: 'Intervenant',
  STAFF: 'Poste',
  OTHER: 'Autre',
};

/** Ligne sous le nom dans la liste (maquette, #404) : « JL · Poste ». */
export function teacherListDetail(teacher: Pick<Teacher, 'acronym' | 'status'>): string {
  const status = teacher.status ? STATUS_LABELS[teacher.status] : 'Statut non défini';
  return [teacher.acronym, status].filter(Boolean).join(' · ');
}
