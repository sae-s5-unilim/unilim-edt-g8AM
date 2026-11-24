import type { Teacher } from '@/types/models/teachers';

/** Ligne sous le nom dans la liste : « JL · Enseignant-chercheur ». */
export function teacherListDetail(teacher: Pick<Teacher, 'acronym' | 'category'>): string {
  const category = teacher.category?.name ?? 'Catégorie non définie';
  return [teacher.acronym, category].filter(Boolean).join(' · ');
}
