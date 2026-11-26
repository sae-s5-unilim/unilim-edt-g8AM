/**
 * Couleurs de la maquette, toutes reprises de l'application : le rose du
 * bouton principal, le violet des boutons de modification, le vert de la connexion, le rouge de
 * fermeture et de suppression. `tailwind.config.js` les expose sous ces noms (`bg-brand`,
 * `text-brand-ink`, `bg-course-td`…), et `css/app.css` s'en sert pour les styles communs.
 *
 * Les couleurs des types de cours viennent d'abord de l'API (`/course-type-styles`, modifiables) :
 * celles d'ici ne servent que de valeurs par défaut (légende, pastilles sans données chargées).
 */
export const themeColors = {
  /** Texte principal et texte secondaire (slate-900, slate-600). */
  ink: { DEFAULT: '#0f172a', muted: '#475569' },
  /** Rose : bouton principal, élément sélectionné. `ink` sert au texte rose sur fond clair. */
  brand: {
    DEFAULT: '#ffd8e4',
    hover: '#ffc4d6',
    tint: '#fce7f3',
    line: '#f9a8d4',
    ink: '#be185d',
  },
  /** Violet : modifier. */
  edit: { DEFAULT: '#e8def8', hover: '#dccdf5', line: '#cdbdf0' },
  /** Vert : valider, se connecter. Texte foncé : le blanc est trop peu contrasté sur ce vert. */
  success: { DEFAULT: '#72c489', hover: '#62b87a', line: '#4ea66a' },
  /** Rouge : fermer, supprimer. Texte blanc. */
  danger: { DEFAULT: '#dc2626', hover: '#b91c1c' },
  /** Types de cours : fond de la carte et barre plus foncée sur le côté. */
  course: {
    cm: '#ffff0c',
    'cm-bar': '#b3b300',
    td: '#ffbbb4',
    'td-bar': '#d9786d',
    tp: '#b4ffff',
    'tp-bar': '#4fb3b3',
    sae: '#a0ffa0',
    'sae-bar': '#4cb34c',
    /** Évaluation : remplace la couleur du type de cours dans les grilles de l'emploi du temps. */
    evaluation: '#ff10f0',
  },
  /**
   * Grilles de l'emploi du temps. Traits : le jour est le plus marqué, puis le groupe, puis le
   * sous-groupe ; l'heure pleine en trait continu, la demi-heure en tirets.
   * Bandes : un groupe sur deux sur fond bleuté, le second sous-groupe d'un groupe un ton plus clair.
   */
  grid: {
    line: {
      day: '#64748b',
      group: '#94a3b8',
      subgroup: '#cbd5e1',
      hour: '#94a3b8',
      halfHour: '#cbd5e1',
    },
    band: {
      plain: '#ffffff',
      plainLight: '#f6f7fe',
      tinted: '#e3e9fb',
      tintedLight: '#eceffc',
      /** Étiquette du groupe, un ton plus foncé que sa bande. */
      plainLabel: '#eef2ff',
      tintedLabel: '#d9e0f8',
    },
  },
} as const;

/** Rayons et ombres de la maquette : un pour les contrôles, un pour les cartes. */
export const themeRadius = { ctl: '8px', card: '12px' } as const;
export const themeShadow = {
  card: '0 1px 2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.06)',
  pop: '0 10px 30px rgba(15, 23, 42, 0.18)',
} as const;
