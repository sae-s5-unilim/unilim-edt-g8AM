import type { YearService } from '@unilim-edt/shared';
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

  return { getYearService };
};
