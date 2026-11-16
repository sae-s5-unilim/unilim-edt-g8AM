import type { CreateHoliday, Holiday, UpdateHoliday, Week, Year } from '@unilim-edt/shared';
import { api, rejectWithMessage } from '@/api/client';

export const useHolidaysService = () => {
  const getHolidays = (yearId: number): Promise<Holiday[]> =>
    api
      .get<Holiday[]>(`/years/${yearId}/holidays`, { cache: false })
      .then((res) => res.data)
      .catch(rejectWithMessage);

  const createHoliday = (yearId: number, data: CreateHoliday): Promise<Holiday> =>
    api
      .post<Holiday>(`/years/${yearId}/holidays`, data)
      .then((res) => res.data)
      .catch(rejectWithMessage);

  const updateHoliday = (id: number, data: UpdateHoliday): Promise<Holiday> =>
    api
      .patch<Holiday>(`/holidays/${id}`, data)
      .then((res) => res.data)
      .catch(rejectWithMessage);

  const deleteHoliday = (id: number): Promise<void> =>
    api
      .delete(`/holidays/${id}`)
      .then(() => undefined)
      .catch(rejectWithMessage);

  const syncHolidays = (
    yearId: number,
    zone?: string,
  ): Promise<{ message: string; count: number; holidays: Holiday[] }> =>
    api
      .post<{ message: string; count: number; holidays: Holiday[] }>(
        `/years/${yearId}/holidays/sync`,
        zone ? { zone } : {},
      )
      .then((res) => res.data)
      .catch(rejectWithMessage);

  const recalculateWeeks = (yearId: number): Promise<Week[]> =>
    api
      .post<Week[]>(`/years/${yearId}/recalculate-weeks`)
      .then((res) => res.data)
      .catch(rejectWithMessage);

  const updateYearStartDate = (yearId: number, startDate: string | null): Promise<Year> =>
    api
      .patch<Year>(`/years/${yearId}`, { startDate })
      .then((res) => res.data)
      .catch(rejectWithMessage);

  const updateYearConfig = (
    yearId: number,
    data: { startDate?: string | null; schoolZone?: string | null },
  ): Promise<Year> =>
    api
      .patch<Year>(`/years/${yearId}`, data)
      .then((res) => res.data)
      .catch(rejectWithMessage);

  const getWeeks = (yearId: number): Promise<Week[]> =>
    api
      .get<Week[]>(`/years/${yearId}/weeks`, { cache: false })
      .then((res) => res.data)
      .catch(rejectWithMessage);

  return {
    getHolidays,
    createHoliday,
    updateHoliday,
    deleteHoliday,
    syncHolidays,
    recalculateWeeks,
    updateYearStartDate,
    updateYearConfig,
    getWeeks,
  };
};
