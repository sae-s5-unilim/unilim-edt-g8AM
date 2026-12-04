import { MenuItem } from '@/types/models/utils';

const provisionnalCalendarMenuItems: MenuItem[] = [
  {
    iconClass: 'Calendar',
    label: 'Calendrier Prévisionnel',
    route: 'editeur',
  },
  {
    iconClass: 'Book',
    label: 'Enseignants/Enseignements/Salles',
    route: 'enseignants-enseignements',
  },
  { iconClass: 'User', label: 'Groupes', route: 'groupes' },
];

const configurationsMenuItems: MenuItem[] = [
  {
    iconClass: 'User',
    label: 'Utilisateurs',
    route: 'utilisateurs',
  },
  {
    iconClass: 'Book',
    label: 'Enseignements',
    route: 'enseignements',
  },
  {
    iconClass: 'Users',
    label: 'Catégories de personnel',
    route: 'categories',
  },
  {
    iconClass: 'Calendar',
    label: 'Jours fériés et vacances',
    route: 'jours-feries',
  },
];

export const sidebarMenuItems: MenuItem[] = [
  { iconClass: 'UserCircle', label: 'Profil', route: 'profil' },
  {
    iconClass: 'Calendar',
    label: 'Calendrier Prévisionnel',
    route: 'calendrier-previsionnel',
    submenu: provisionnalCalendarMenuItems,
  },
  { iconClass: 'Clock', label: 'EDT', route: 'timetable' },
  { iconClass: 'BarChart', label: 'Statistiques', route: 'stats' },
  {
    iconClass: 'NotebookText',
    label: 'Service',
    route: 'service',
  },
  {
    iconClass: 'Settings',
    label: 'Configurations',
    route: 'configurations',
    submenu: configurationsMenuItems,
  },
];
