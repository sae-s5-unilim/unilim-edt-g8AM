import type { Teacher, YearService } from '@unilim-edt/shared';
import { isAxiosError } from 'axios';
import { api, rejectWithMessage } from '@/api/client';

export const useServiceHoursService = () => {
  /**
   * Service des enseignants d'une année : `GET /api/years/:yearId/service`. Avec `teachingId`,
   * seulement cette ressource et ses enseignants (l'avancement reste sur tout le service).
   */
  const getYearService = (yearId: number, teachingId?: number): Promise<YearService> =>
    api
      .get<YearService>(`/years/${yearId}/service`, { params: { teachingId } })
      .then((response) => response.data)
      .catch(rejectWithMessage);

  /**
   * Le compte est-il enseignant de cette année ? `GET /api/years/:yearId/teachers/user/:userId`
   * répond 404 sinon. Sert à montrer « Service » à un lecteur enseignant (#389).
   */
  const isTeacherOfYear = (yearId: number, userId: number): Promise<boolean> =>
    api
      .get<Teacher>(`/years/${yearId}/teachers/user/${userId}`)
      .then(() => true)
      .catch((error: unknown) =>
        isAxiosError(error) && error.response?.status === 404 ? false : rejectWithMessage(error),
      );

  return { getYearService, isTeacherOfYear };
};
