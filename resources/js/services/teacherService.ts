import axios from "axios";
import { API_ENDPOINTS, MESSAGES } from "@/constants";
import { Teacher, TeacherInput, TeacherUpdateInput, User } from "@/types/models/teachers";

export const useTeacherService = () => {
    const getTeachers = (yearId: number): Promise<Teacher[]> => {
        return new Promise((resolve, reject) =>
            axios
                .get(`${API_ENDPOINTS.TEACHERS}/${yearId}`)
                .then((response) => {
                    resolve(
                        response.data.map((teacher: any) => {
                            return {
                                name:
                                    teacher.firstname + " " + teacher.lastname,
                                ...teacher,
                            };
                        })
                    );
                })
                .catch((error) => {
                    if (error.response?.data?.error) {
                        reject(error.response.data.error);
                    } else {
                        reject(MESSAGES.DEFAULT_ERROR_MESSAGE);
                    }
                })
        );
    };

    const getTeacher = (teacherId: number, users: User[]): Promise<Teacher> => {
        return new Promise((resolve, reject) =>
            axios
                .get(`${API_ENDPOINTS.TEACHER}/${teacherId}`)
                .then((response) =>
                    resolve({
                        acronym: response.data.acronym,
                        user: users.find((u) => u.id === response.data.user_id),
                        ...response.data,
                    })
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

    const addTeacher = (
        promotionId: number,
        teacher: TeacherInput
    ): Promise<Teacher> => {
        return new Promise((resolve, reject) =>
            axios
                .post(`${API_ENDPOINTS.TEACHER}/${promotionId}`, {
                    user_id: teacher.user?.id,
                })
                .then((response) => resolve(response.data))
                .catch((error) => {
                    if (error.response?.data?.error) {
                        reject(error.response.data.error);
                    } else {
                        reject(MESSAGES.DEFAULT_ERROR_MESSAGE);
                    }
                })
        );
    };

    const updateTeacher = (teacher: TeacherUpdateInput): Promise<Teacher> => {
        return new Promise((resolve, reject) =>
            axios
                .put(`${API_ENDPOINTS.TEACHER}/${teacher.id}`, {
                    user_id: teacher.user?.id,
                    availabilities: teacher.availabilities || [],
                })
                .then((response) => resolve(response.data))
                .catch((error) => {
                    console.error('Erreur complète:', error);
                    console.error('Réponse:', error.response);
                    console.error('Données:', error.response?.data);
                    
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

    const deleteTeacher = (teacherId: number): Promise<Teacher> => {
        return new Promise((resolve, reject) =>
            axios
                .delete(`${API_ENDPOINTS.TEACHER}/${teacherId}`)
                .then((response) => resolve(response.data))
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
        getTeachers,
        getTeacher,
        addTeacher,
        updateTeacher,
        deleteTeacher,
    };
};
