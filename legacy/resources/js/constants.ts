export const API_ENDPOINTS = {
    PROMOTION: "/api/promotion",
    PROMOTIONS: "/api/promotions",
    GROUP: "/api/group",
    GROUPS: "/api/groups",
    SUBGROUP: "/api/subgroup",
    SUBGROUPS: "/api/subgroups",
    TEACHING: "/api/teaching",
    TEACHINGS: "/api/teachings",
    TEACHER: "/api/teacher",
    TEACHERS: "/api/teachers",
    ROOM: "/api/rooms",
    ROOMS: "/api/rooms",
    SLOT_TYPES: "/api/slot-types",
    PERIODS: "/api/periods",
    PERIOD: "/api/period",
    USER: "/api/user",
    USERS: "/api/users",
};

export const MESSAGES = {
    DEFAULT_ERROR_MESSAGE: "Une erreur inattendue est survenue.",
    EMPTY_PROMOTION_NAME_ERROR_MESSAGE:
        "Le nom de la promotion ne peut pas être vide",
    EMPTY_GROUP_NAME_ERROR_MESSAGE: "Le nom du groupe ne peut pas être vide",
    EMPTY_SUBGROUP_NAME_ERROR_MESSAGE:
        "Le nom du sous-groupe ne peut pas être vide",
    INVALID_SUBGROUP_STUDENTS_COUNT_ERROR_MESSAGE:
        "Le nombre d'étudiants doit être un nombre positif",
    EMPTY_TEACHING_NAME_ERROR_MESSAGE:
        "Le nom de la ressource ne peut pas être vide",
    EMPTY_APOGEE_CODE_ERROR_MESSAGE: "Le code Apogée ne peut pas être vide",
    EMPTY_PERIOD_ERROR_MESSAGE: "La periode ne peut pas être vide",
    EMPTY_ROOM_NAME_ERROR_MESSAGE: "Le nom de la salle ne peut pas être vide",
    FETCH_PERIODS_ERROR_MESSAGE:
        "Une erreur est survenue lors de la récupération des periodes",
    EMPTY_SEMESTER_SELECTION_ERROR_MESSAGE:
        "Sélectionnez au moins un semestre",
};

export const TIMETABLE_GENERATION_TIMEOUT = 120000; // 120 seconds