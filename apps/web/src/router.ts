import type { Role } from '@unilim-edt/shared';
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '@/stores/authStore';

declare module 'vue-router' {
  interface RouteMeta {
    /** Titre de l'onglet. */
    title?: string;
    /** Description pour le référencement et les moteurs de recherche. */
    description?: string;
    /** Rôles autorisés ; absent = toute personne connectée. */
    roles?: Role[];
    /** Page accessible sans être connecté. */
    public?: boolean;
    /** Même page pour les autres rôles : ils y sont envoyés au lieu de se voir refuser l'accès. */
    otherRolesPath?: string;
  }
}

const EVERYONE: Role[] = ['ADMIN', 'SUPERVISOR', 'VIEWER'];
const READERS: Role[] = ['SUPERVISOR', 'VIEWER'];
const ADMIN: Role[] = ['ADMIN'];

/** Mêmes adresses que l'ancienne application. */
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
    meta: {
      title: 'Connexion',
      description:
        'Connexion à la plateforme de calendrier prévisionnel et gestion des emplois du temps du BUT informatique de l’IUT du Limousin.',
      public: true,
    },
  },
  {
    path: '/create-personal-password',
    component: () => import('@/pages/PersonalPasswordPage.vue'),
    meta: {
      title: 'Mot de passe personnel',
      description:
        'Configuration du mot de passe personnel pour sécuriser votre compte enseignant ou gestionnaire.',
    },
  },
  {
    path: '/profil',
    component: () => import('@/pages/ProfilePage.vue'),
    meta: { title: 'Profil', roles: EVERYONE },
  },
  {
    path: '/calendrier-previsionnel',
    component: () => import('@/pages/AdminCalendarPage.vue'),
    meta: {
      title: 'Calendrier prévisionnel',
      description:
        'Consultation du calendrier prévisionnel des enseignements par semaine et promotion.',
      roles: READERS,
      otherRolesPath: '/calendrier-previsionnel/editeur',
    },
  },
  {
    path: '/calendrier-previsionnel/editeur',
    component: () => import('@/pages/AdminCalendarPage.vue'),
    meta: {
      title: 'Calendrier prévisionnel',
      description:
        'Édition et planification des créneaux prévisionnels de cours, TD et TP pour les promotions.',
      roles: ADMIN,
      otherRolesPath: '/calendrier-previsionnel',
    },
  },
  {
    path: '/calendrier-previsionnel/groupes',
    component: () => import('@/pages/GroupsPage.vue'),
    meta: {
      title: 'Groupes',
      description:
        'Gestion des promotions, groupes de travaux dirigés (TD) et sous-groupes de TP du département.',
      roles: ADMIN,
    },
  },
  {
    path: '/calendrier-previsionnel/enseignants-enseignements',
    component: () => import('@/pages/TeachersTeachingsPage.vue'),
    meta: {
      title: 'Enseignants, enseignements et salles',
      description:
        'Affectation des modules pédagogiques, répartition des heures de cours et gestion des disponibilités.',
      roles: ADMIN,
    },
  },
  {
    path: '/timetable',
    component: () => import('@/pages/TimetablePage.vue'),
    meta: {
      title: 'Emploi du temps',
      description:
        'Génération automatique sous contraintes et consultation des emplois du temps hebdomadaires.',
      roles: EVERYONE,
    },
  },
  {
    path: '/service',
    component: () => import('@/pages/ServicePage.vue'),
    meta: {
      title: 'Service',
      description:
        'Suivi des volumes d’heures de service statutaires et complémentaires des enseignants.',
      roles: EVERYONE,
    },
  },
  {
    path: '/stats',
    component: () => import('@/pages/StatsPage.vue'),
    meta: {
      title: 'Statistiques',
      description:
        'Tableaux de bord statistiques et récapitulatif des volumes horaires de la formation.',
      roles: ADMIN,
    },
  },
  { path: '/configurations', redirect: '/configurations/utilisateurs' },
  { path: '/configurations/labels', redirect: '/configurations/utilisateurs' },
  {
    path: '/configurations/utilisateurs',
    component: () => import('@/pages/UsersManagementPage.vue'),
    meta: {
      title: 'Utilisateurs',
      description:
        'Administration des utilisateurs, attribution des rôles et autorisations d’accès.',
      roles: ADMIN,
    },
  },
  {
    path: '/configurations/enseignements',
    component: () => import('@/pages/TeachingsAssignmentsPage.vue'),
    meta: {
      title: 'Enseignements et affectations',
      description:
        'Association des enseignants aux ressources pédagogiques par promotion et par type de cours (CM, TD, TP).',
      roles: ADMIN,
    },
  },
  {
    path: '/configurations/categories',
    component: () => import('@/pages/TeacherCategoriesPage.vue'),
    meta: {
      title: 'Catégories de personnel',
      description:
        'Heures dues et limites de chaque catégorie de personnel, utilisées par la page Service et le solveur.',
      roles: ADMIN,
    },
  },
  {
    path: '/configurations/jours-feries',
    component: () => import('@/pages/HolidaysManagementPage.vue'),
    meta: {
      title: 'Jours fériés et vacances',
      description:
        'Gestion du calendrier scolaire, date de rentrée, jours fériés et vacances universitaires.',
      roles: ADMIN,
    },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'page-introuvable',
    component: () => import('@/pages/NotFoundPage.vue'),
    meta: { title: 'Page introuvable' },
  },
  {
    // Même forme que la précédente, jamais choisie d'après l'adresse : la garde y envoie par son nom,
    // et l'adresse demandée reste affichée.
    path: '/:pathMatch(.*)*',
    name: 'acces-refuse',
    component: () => import('@/pages/AccessDeniedPage.vue'),
    meta: { title: 'Accès refusé' },
  },
];

export const router = createRouter({ history: createWebHistory(), routes });

router.beforeEach(async (to) => {
  const auth = useAuthStore();

  // Pour les pages publiques (ex: /login), ne pas bloquer le rendu : chargement en arrière-plan
  if (to.meta.public) {
    if (!auth.isInitialized) {
      void auth.load();
    }
    return true;
  }

  // Pour les pages privées, initialiser une seule fois l'utilisateur sans recharger à chaque changement de page
  if (!auth.isInitialized) {
    await auth.load();
  }

  if (!auth.user) {
    return '/login';
  }
  // Première connexion : rien d'autre tant que le mot de passe personnel n'est pas choisi.
  if (auth.mustChoosePassword && to.path !== '/create-personal-password') {
    return '/create-personal-password';
  }
  if (to.meta.roles && !to.meta.roles.includes(auth.user.role)) {
    return (
      to.meta.otherRolesPath ?? {
        name: 'acces-refuse',
        params: { pathMatch: to.path.slice(1).split('/') },
      }
    );
  }
  return true;
});

const DEFAULT_DESCRIPTION =
  'Calendrier prévisionnel et génération des emplois du temps — IUT du Limousin';

router.afterEach((to) => {
  document.title = to.meta.title
    ? `${to.meta.title} - Calendrier prévisionnel`
    : 'Calendrier prévisionnel';

  const description = to.meta.description ?? DEFAULT_DESCRIPTION;
  let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (!metaDesc) {
    metaDesc = document.createElement('meta');
    metaDesc.name = 'description';
    document.head.appendChild(metaDesc);
  }
  metaDesc.content = description;
});
