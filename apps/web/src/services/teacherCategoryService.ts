import type { TeacherCategory, TeacherCategoryInput } from '@unilim-edt/shared';
import { api, apiCache, rejectWithMessage } from '@/api/client';

/**
 * Les enseignants et la page Service affichent le nom et les heures dues de leur catégorie :
 * après une modification, leurs réponses gardées en cache sont périmées.
 */
const forgetTeachersCache = (): void => {
  apiCache.invalidate(/teachers/);
  apiCache.invalidate(/service/);
};

export const useTeacherCategoryService = () => {
  // Pas de cache : le nombre d'enseignants change quand on attribue une catégorie ailleurs.
  const getCategories = (): Promise<TeacherCategory[]> =>
    api
      .get<TeacherCategory[]>('/teacher-categories', { cache: false })
      .then((res) => res.data)
      .catch(rejectWithMessage);

  const createCategory = (data: TeacherCategoryInput): Promise<TeacherCategory> =>
    api
      .post<TeacherCategory>('/teacher-categories', data)
      .then((res) => res.data)
      .catch(rejectWithMessage);

  const updateCategory = (id: number, data: TeacherCategoryInput): Promise<TeacherCategory> =>
    api
      .put<TeacherCategory>(`/teacher-categories/${id}`, data)
      .then((res) => {
        forgetTeachersCache();
        return res.data;
      })
      .catch(rejectWithMessage);

  const deleteCategory = (id: number): Promise<void> =>
    api
      .delete(`/teacher-categories/${id}`)
      .then(() => undefined)
      .catch(rejectWithMessage);

  return { getCategories, createCategory, updateCategory, deleteCategory };
};
