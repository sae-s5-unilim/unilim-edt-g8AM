import type { Role } from '@unilim-edt/shared';
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '@/stores/authStore';

declare module 'vue-router' {
  interface RouteMeta {
    /** Titre de l'onglet. */
    title?: string;
    /** Rôles autorisés ; absent = toute personne connectée. */
    roles?: Role[];
    /** Page accessible sans être connecté. */
    public?: boolean;
  }
}

const EVERYONE: Role[] = ['ADMIN', 'SUPERVISOR', 'VIEWER'];
const READERS: Role[] = ['SUPERVISOR', 'VIEWER'];
const ADMIN: Role[] = ['ADMIN'];

/** Mêmes adresses que l'ancienne application (legacy/routes/web.php). */
const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: () => {
      const auth = useAuthStore();
      return auth.isAdmin ? '/calendrier-previsionnel/editeur' : '/calendrier-previsionnel';
    },
  },
  {
    path: '/login',
    component: () => import('@/pages/LoginPage.vue'),
    meta: { title: 'Connexion', public: true },
  },
  {
    path: '/create-personal-password',
    component: () => import('@/pages/PersonalPasswordPage.vue'),
    meta: { title: 'Mot de passe personnel' },
  },
  {
    path: '/profil',
    component: () => import('@/pages/ProfilePage.vue'),
    meta: { title: 'Profil', roles: EVERYONE },
  },
  {
    path: '/calendrier-previsionnel',
    component: () => import('@/pages/AdminCalendarPage.vue'),
    meta: { title: 'Calendrier prévisionnel', roles: READERS },
  },
  {
    path: '/calendrier-previsionnel/editeur',
    component: () => import('@/pages/AdminCalendarPage.vue'),
    meta: { title: 'Calendrier prévisionnel', roles: ADMIN },
  },
  {
    path: '/calendrier-previsionnel/groupes',
    component: () => import('@/pages/GroupsPage.vue'),
    meta: { title: 'Groupes', roles: ADMIN },
  },
  {
    path: '/calendrier-previsionnel/enseignants-enseignements',
    component: () => import('@/pages/TeachersTeachingsPage.vue'),
    meta: { title: 'Enseignants et enseignements', roles: ADMIN },
  },
  {
    path: '/timetable',
    component: () => import('@/pages/TimetablePage.vue'),
    meta: { title: 'Emploi du temps', roles: EVERYONE },
  },
  {
    path: '/service',
    component: () => import('@/pages/WorkInProgressPage.vue'),
    meta: { title: 'Service', roles: EVERYONE },
  },
  {
    path: '/stats',
    component: () => import('@/pages/StatsPage.vue'),
    meta: { title: 'Statistiques', roles: ADMIN },
  },
  { path: '/configurations', redirect: '/configurations/labels' },
  {
    path: '/configurations/labels',
    component: () => import('@/pages/ConfigPage.vue'),
    meta: { title: 'Libellés', roles: ADMIN },
  },
  {
    path: '/configurations/utilisateurs',
    component: () => import('@/pages/UsersManagementPage.vue'),
    meta: { title: 'Utilisateurs', roles: ADMIN },
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

export const router = createRouter({ history: createWebHistory(), routes });

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.user) {
    await auth.load();
  }
  if (to.meta.public) {
    return true;
  }
  if (!auth.user) {
    return '/login';
  }
  // Première connexion : rien d'autre tant que le mot de passe personnel n'est pas choisi.
  if (auth.mustChoosePassword && to.path !== '/create-personal-password') {
    return '/create-personal-password';
  }
  if (to.meta.roles && !to.meta.roles.includes(auth.user.role)) {
    return '/';
  }
  return true;
});

router.afterEach((to) => {
  document.title = to.meta.title
    ? `${to.meta.title} - Calendrier prévisionnel`
    : 'Calendrier prévisionnel';
});
