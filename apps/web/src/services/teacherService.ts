import type { Availability, Teacher as ApiTeacher } from '@unilim-edt/shared';
import { api, rejectWithMessage } from '@/api/client';
import type { Teacher, TeacherInput, TeacherUpdateInput, User } from '@/types/models/teachers';
import {
  fromLegacyAvailability,
  groupAvailabilitiesToLegacy,
  toLegacyTeacher,
} from '@/services/adapters';

export const useTeacherService = () => {
  /** Enseignants d'une année : `GET /api/years/:yearId/teachers`. */
  const getTeachers = (yearId: number): Promise<Teacher[]> =>
    api
      .get<ApiTeacher[]>(`/years/${yearId}/teachers`)
      .then((response) => response.data.map(toLegacyTeacher))
      .catch(rejectWithMessage);

  /** Un enseignant avec ses plages d'indisponibilité. */
  const getTeacher = async (teacherId: number, users: User[] = []): Promise<Teacher> => {
    try {
      const [teacher, availabilities] = await Promise.all([
        api.get<ApiTeacher>(`/teachers/${teacherId}`),
        api.get<Availability[]>(`/teachers/${teacherId}/availabilities`),
      ]);
      const legacy = toLegacyTeacher(teacher.data);
      return {
        ...legacy,
        user: users.find((u) => u.id === teacher.data.userId) ?? legacy.user,
        availabilities: groupAvailabilitiesToLegacy(availabilities.data).map((a) => ({
          ...a,
          name: '',
          teacher_id: teacherId,
        })),
      };
    } catch (error) {
      return rejectWithMessage(error);
    }
  };

  /** Fait enseigner un utilisateur sur une année : `POST /api/years/:yearId/teachers`. */
  const addTeacher = (yearId: number, teacher: TeacherInput): Promise<Teacher> =>
    api
      .post<ApiTeacher>(`/years/${yearId}/teachers`, {
        userId: teacher.user?.id,
        categoryId: teacher.categoryId ?? null,
      })
      .then((response) => toLegacyTeacher(response.data))
      .catch(rejectWithMessage);

  /**
   * Remplace les plages d'un enseignant par celles du formulaire. L'API gère les plages une
   * par une : les anciennes sont supprimées, puis les nouvelles ajoutées.
   * Met aussi à jour les informations de l'enseignant.
   */
  const updateTeacher = async (teacher: TeacherUpdateInput): Promise<Teacher> => {
    try {
      if (teacher.categoryId !== undefined) {
        await api.patch(`/teachers/${teacher.id}`, { categoryId: teacher.categoryId });
      }

      const current = await api.get<Availability[]>(`/teachers/${teacher.id}/availabilities`, {
        cache: false,
      });
      const deletedSeries = new Set<string>();
      for (const a of current.data) {
        if (a.seriesId) {
          if (!deletedSeries.has(a.seriesId)) {
            deletedSeries.add(a.seriesId);
            await api.delete(`/teacher-availabilities/series/${a.seriesId}`);
          }
        } else {
          await api.delete(`/teacher-availabilities/${a.id}`);
        }
      }
      for (const a of teacher.availabilities ?? []) {
        if (a.is_recurring && a.week_ids && a.week_ids.length > 0) {
          const seriesId = a.series_id || crypto.randomUUID();
          for (const w of a.week_ids) {
            await api.post(`/teachers/${teacher.id}/availabilities`, {
              ...fromLegacyAvailability(a),
              weekId: w,
              recurrent: true,
              seriesId,
            });
          }
        } else {
          await api.post(`/teachers/${teacher.id}/availabilities`, fromLegacyAvailability(a));
        }
      }
      return await getTeacher(teacher.id);
    } catch (error) {
      return rejectWithMessage(error);
    }
  };

  const deleteTeacher = (teacherId: number): Promise<void> =>
    api
      .delete(`/teachers/${teacherId}`)
      .then(() => undefined)
      .catch(rejectWithMessage);

  return { getTeachers, getTeacher, addTeacher, updateTeacher, deleteTeacher };
};
