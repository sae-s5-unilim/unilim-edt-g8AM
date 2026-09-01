import axios from "axios";
import { API_ENDPOINTS, MESSAGES } from "@/constants";
import { Room, RoomInput, RoomUpdateInput } from "@/types/models/rooms";

const mapRoom = (room: any): Room => ({
    id: room.id,
    name: room.name,
    seat_capacity: room.seat_capacity ?? room.capacity ?? 0,
    computer_capacity: room.computer_capacity ?? 0,
    exam_capacity: room.exam_capacity ?? 0,
    availabilities: (room.availabilities || []).map((a: any) => ({
        id: a.id,
        room_id: a.room_id ?? room.id,
        week_id: a.week_id,
        day_id_enum: a.day_id_enum,
        available_from: a.available_from,
        available_to: a.available_to,
        is_recurring: a.is_recurring,
    }))
});

export const useRoomService = () => {
    const getRooms = (): Promise<Room[]> => {
        return new Promise((resolve, reject) =>
            axios
                .get(API_ENDPOINTS.ROOMS)
                .then((response) =>
                    resolve(response.data.map((room: any) => mapRoom(room)))
                )
                .catch((error) => {
                    if (error.response?.data?.error) {
                        reject(error.response.data.error);
                    } else {
                        reject(MESSAGES.DEFAULT_ERROR_MESSAGE);
                    }
                })
        );
    };

    const addRoom = (room: RoomInput): Promise<Room> => {
        return new Promise((resolve, reject) =>
            axios
                .post(API_ENDPOINTS.ROOMS, room)
                .then((response) =>
                    resolve(mapRoom(response.data.room ?? response.data))
                )
                .catch((error) => {
                    if (error.response?.data?.message) {
                        reject(error.response.data.message);
                    } else if (error.response?.data?.error) {
                        reject(error.response.data.error);
                    } else {
                        reject(MESSAGES.DEFAULT_ERROR_MESSAGE);
                    }
                })
        );
    };

    const updateRoom = (room: RoomUpdateInput, yearId?: number): Promise<Room> => {
        return new Promise((resolve, reject) =>
            axios
                .put(`${API_ENDPOINTS.ROOM}/${room.id}`, {
                    name: room.name,
                    seat_capacity: room.seat_capacity,
                    computer_capacity: room.computer_capacity,
                    exam_capacity: room.exam_capacity,
                    year_id: yearId,
                    availabilities: room.availabilities || [],
                })
                .then((response) => resolve(mapRoom(response.data.room ?? response.data)))
                .catch((error) => {
                    console.error('Erreur mise à jour salle:', error?.response ?? error);
                    if (error.response?.data?.error) {
                        reject(error.response.data.error);
                    } else if (error.response?.data?.message) {
                        reject(error.response.data.message);
                    } else {
                        reject(MESSAGES.DEFAULT_ERROR_MESSAGE);
                    }
                })
        );
    };


    const deleteRoom = (roomId: number): Promise<void> => {
        return new Promise((resolve, reject) =>
            axios
                .delete(`${API_ENDPOINTS.ROOMS}/${roomId}`)
                .then(() => resolve())
                .catch((error) => {
                    if (error.response?.data?.message) {
                        reject(error.response.data.message);
                    } else if (error.response?.data?.error) {
                        reject(error.response.data.error);
                    } else {
                        reject(MESSAGES.DEFAULT_ERROR_MESSAGE);
                    }
                })
        );
    };

    const getRoom = (roomId: number): Promise<Room> => {
        return new Promise((resolve, reject) =>
            axios
                .get(`${API_ENDPOINTS.ROOMS}/${roomId}`)
                .then((response) => resolve(mapRoom(response.data)))
                .catch((error) => {
                    if (error.response?.data?.error) {
                        reject(error.response.data.error);
                    } else {
                        reject(MESSAGES.DEFAULT_ERROR_MESSAGE);
                    }
                })
        );
    };

    return {
        getRooms,
        getRoom,
        addRoom,
        updateRoom,
        deleteRoom,
    };
};
