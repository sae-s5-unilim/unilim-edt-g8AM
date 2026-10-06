import { MenuItem } from "@/types/models/utils";

const provisionnalCalendarMenuItems: MenuItem[] = [
    {
        iconClass: "Calendar",
        label: "Calendrier Prévisionnels",
        route: "editeur",
    },
    {
        iconClass: "Book",
        label: "Enseignants/Enseignements",
        route: "enseignants-enseignements",
    },
    { iconClass: "User", label: "Groupes", route: "groupes" },
];

const configurationMenuItems: MenuItem[] = [
    { iconClass: "Pen", label: 'Libéllés', route: 'labels' },
    { iconClass: "User", label: 'Utilisateurs', route: 'utilisateurs' }
];

export const sidebarMenuItems: MenuItem[] = [
    {
        iconClass: "Calendar",
        label: "Calendrier Prévisionnel",
        route: "calendrier-previsionnel",
        submenu: provisionnalCalendarMenuItems,
    },
    { iconClass: "Clock", label: "EDT", route: "timetable" },
    { iconClass: "BarChart", label: "Statistiques", route: "stats" },
    {
        iconClass: "NotebookText",
        label: "Service",
        route: "service",
        disable: true,
    },
    {
        iconClass: "Settings",
        label: "Configurations",
        route: "configurations",
        submenu: configurationMenuItems,
    },
];
