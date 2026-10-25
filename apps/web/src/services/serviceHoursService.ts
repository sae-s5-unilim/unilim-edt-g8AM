import type { YearService } from '@unilim-edt/shared';
import { api, rejectWithMessage } from '@/api/client';

export const useServiceHoursService = () => {
  /** Service de tous les enseignants d'une année : `GET /api/years/:yearId/service`. */
  const getYearService = (yearId: number): Promise<YearService> =>
    api
      .get<YearService>(`/years/${yearId}/service`)
      .then((response) => response.data)
      .catch(rejectWithMessage);

  return { getYearService };
};
