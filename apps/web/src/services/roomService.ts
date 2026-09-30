import type { Availability, Room as ApiRoom, Year } from "@unilim-edt/shared";
import { api, rejectWithMessage } from "@/api/client";
import type { Room, RoomAvailabilityInput, RoomInput, RoomUpdateInput } from "@/types/models/rooms";
import { fromLegacyAvailability, toLegacyAvailability } from "@/services/adapters";

const toLegacyRoom = (room: ApiRoom, availabilities: Availability[] = []): Room => ({
    id: room.id,
    name: room.name,
    seat_capacity: room.seatCapacity,
    computer_capacity: room.computerCapacity,
    exam_capacity: room.examCapacity,
    availabilities: availabilities.map((a) => ({
        ...toLegacyAvailability(a),
        name: "",
        room_id: room.id,
        week_id: a.weekId ?? 0,
    })),
});

const fromLegacyRoom = (room: RoomInput) => ({
    name: room.name,
    seatCapacity: Number(room.seat_capacity),
    computerCapacity: Number(room.computer_capacity),
    examCapacity: Number(room.exam_capacity),
});

/**
 * Année des plages d'une salle. Sans année précisée, la première : c'est ce que faisait
 * l'ancienne application, qui appliquait les plages à toutes les semaines existantes.
 */
async function resolveYearId(yearId?: number): Promise<number | undefined> {
    return yearId ?? (await api.get<Year[]>("/years")).data[0]?.id;
}

/** Les salles sont communes à toutes les années ; leurs plages dépendent d'une année. */
async function replaceAvailabilities(
    roomId: number,
    yearId: number,
    availabilities: RoomAvailabilityInput[],
): Promise<void> {
    const current = await api.get<Availability[]>(`/rooms/${roomId}/availabilities`, {
        params: { yearId },
    });
    for (const a of current.data) {
        await api.delete(`/room-availabilities/${a.id}`);
    }
    for (const a of availabilities) {
        await api.post(`/rooms/${roomId}/availabilities`, { ...fromLegacyAvailability(a), yearId });
    }
}

export const useRoomService = () => {
    const getRooms = (): Promise<Room[]> =>
        api
            .get<ApiRoom[]>("/rooms")
            .then((response) => response.data.map((r) => toLegacyRoom(r)))
            .catch(rejectWithMessage);

    /** Une salle, avec ses plages pour l'année demandée. */
    const getRoom = async (roomId: number, requestedYearId?: number): Promise<Room> => {
        try {
            const yearId = await resolveYearId(requestedYearId);
            const room = (await api.get<ApiRoom>(`/rooms/${roomId}`)).data;
            const availabilities = yearId
                ? (await api.get<Availability[]>(`/rooms/${roomId}/availabilities`, { params: { yearId } }))
                      .data
                : [];
            return toLegacyRoom(room, availabilities);
        } catch (error) {
            return rejectWithMessage(error);
        }
    };

    const addRoom = async (room: RoomInput, requestedYearId?: number): Promise<Room> => {
        try {
            const yearId = await resolveYearId(requestedYearId);
            const created = (await api.post<ApiRoom>("/rooms", fromLegacyRoom(room))).data;
            if (yearId && room.availabilities?.length) {
                await replaceAvailabilities(created.id, yearId, room.availabilities);
            }
            return await getRoom(created.id, yearId);
        } catch (error) {
            return rejectWithMessage(error);
        }
    };

    const updateRoom = async (room: RoomUpdateInput, requestedYearId?: number): Promise<Room> => {
        try {
            const yearId = await resolveYearId(requestedYearId);
            await api.patch(`/rooms/${room.id}`, fromLegacyRoom(room));
            if (yearId) {
                await replaceAvailabilities(room.id, yearId, room.availabilities ?? []);
            }
            return await getRoom(room.id, yearId);
        } catch (error) {
            return rejectWithMessage(error);
        }
    };

    const deleteRoom = (roomId: number): Promise<void> =>
        api
            .delete(`/rooms/${roomId}`)
            .then(() => undefined)
            .catch(rejectWithMessage);

    return { getRooms, getRoom, addRoom, updateRoom, deleteRoom };
};
