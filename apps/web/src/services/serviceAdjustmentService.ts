import type { CreateServiceAdjustment, ServiceAdjustment } from '@unilim-edt/shared';
import { api, rejectWithMessage } from '@/api/client';

/** Ajustements des heures dues d'un enseignant pour son année. */
export const useServiceAdjustmentService = () => {
  /** `GET /api/teachers/:id/service-adjustments`, supprimés compris. */
  const getAdjustments = (teacherId: number): Promise<ServiceAdjustment[]> =>
    api
      .get<ServiceAdjustment[]>(`/teachers/${teacherId}/service-adjustments`, { cache: false })
      .then((response) => response.data)
      .catch(rejectWithMessage);

  /** `POST /api/teachers/:id/service-adjustments` : heures signées et commentaire obligatoire. */
  const addAdjustment = (
    teacherId: number,
    input: CreateServiceAdjustment,
  ): Promise<ServiceAdjustment> =>
    api
      .post<ServiceAdjustment>(`/teachers/${teacherId}/service-adjustments`, input)
      .then((response) => response.data)
      .catch(rejectWithMessage);

  /** `DELETE /api/service-adjustments/:id` : la ligne reste, avec la raison de la suppression. */
  const deleteAdjustment = (id: number, comment: string): Promise<ServiceAdjustment> =>
    api
      .delete<ServiceAdjustment>(`/service-adjustments/${id}`, { data: { comment } })
      .then((response) => response.data)
      .catch(rejectWithMessage);

  return { getAdjustments, addAdjustment, deleteAdjustment };
};
