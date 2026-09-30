import type { CourseType, Teaching as ApiTeaching, TeachingRoom } from "@unilim-edt/shared";
import { api, rejectWithMessage } from "@/api/client";
import type { Period } from "@/types/models/periods";
import type { SlotTypeModel } from "@/types/models/slotTypes";
import { getSlotTypes } from "@/services/displayService";
import type { Teaching } from "@/types/models/teachings";
import { fromLegacyTeaching, toLegacyTeaching } from "@/services/adapters";

export const useTeachingService = () => {
    /** Enseignements d'une année : `GET /api/years/:yearId/teachings`. */
    const getTeachings = (yearId: number, periods: Period[] = []): Promise<Teaching[]> =>
        api
            .get<ApiTeaching[]>(`/years/${yearId}/teachings`)
            .then((response) => response.data.map((t) => toLegacyTeaching(t, periods)))
            .catch(rejectWithMessage);

    const getTeaching = (teachingId: number, periods: Period[] = []): Promise<Teaching> =>
        api
            .get<ApiTeaching>(`/teachings/${teachingId}`)
            .then((response) => toLegacyTeaching(response.data, periods))
            .catch(rejectWithMessage);

    const addTeaching = (yearId: number, teaching: Teaching): Promise<Teaching> =>
        api
            .post<ApiTeaching>(`/years/${yearId}/teachings`, fromLegacyTeaching(teaching))
            .then((response) => toLegacyTeaching(response.data))
            .catch(rejectWithMessage);

    const updateTeaching = (teaching: Teaching): Promise<Teaching> =>
        api
            .patch<ApiTeaching>(`/teachings/${teaching.id}`, fromLegacyTeaching(teaching))
            .then((response) => toLegacyTeaching(response.data))
            .catch(rejectWithMessage);

    const deleteTeaching = (teachingId: number): Promise<void> =>
        api
            .delete(`/teachings/${teachingId}`)
            .then(() => undefined)
            .catch(rejectWithMessage);

    /** Salles possibles d'un enseignement, regroupées par type de cours. */
    const getRoomAssignments = async (
        teachingId: number,
    ): Promise<{ type: SlotTypeModel; rooms: { id: number }[] }[]> => {
        try {
            const [types, rooms] = await Promise.all([
                getSlotTypes(),
                api.get<TeachingRoom[]>(`/teachings/${teachingId}/rooms`),
            ]);
            return types.map((type) => ({
                type,
                rooms: rooms.data
                    .filter((r) => r.courseType === type.courseType)
                    .map((r) => ({ id: r.roomId })),
            }));
        } catch (error) {
            return rejectWithMessage(error);
        }
    };

    /** Remplace les salles possibles : `PUT /api/teachings/:id/rooms`. */
    const setRoomAssignments = async (
        teachingId: number,
        selections: { type: SlotTypeModel; selectedRoomIds: number[] }[],
    ): Promise<void> => {
        try {
            await api.put(
                `/teachings/${teachingId}/rooms`,
                selections.flatMap((s) =>
                    s.selectedRoomIds.map((roomId) => ({
                        roomId,
                        courseType: s.type.acronym as CourseType,
                    })),
                ),
            );
        } catch (error) {
            return rejectWithMessage(error);
        }
    };

    return {
        getTeachings,
        getTeaching,
        addTeaching,
        updateTeaching,
        deleteTeaching,
        getRoomAssignments,
        setRoomAssignments,
    };
};
