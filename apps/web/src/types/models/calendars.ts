export enum SlotType {
  CM = 'CM',
  TD = 'TD',
  TP = 'TP',
  SAE = 'SAE',
}

export interface CalendarTeacher {
  id: number;
  code: string | null;
}

/**
 * @interface CalendarContent
 *
 * Représente le contenu d'une cellule du calendrier.
 */
export interface CalendarContent {
  /**
   * Identifiant du slot.
   */
  id?: number;
  /**
   * Le nombre d'heures.
   */
  hours: number;
  /**
   * Identifiant de la semaine.
   */
  weekId?: number;
  /**
   * Identifiant de l'enseignement.
   */
  teachingId?: number;
  /**
   * Enseignants associés au créneau.
   */
  teachers: CalendarTeacher[];
  /**
   * Codes des enseignants (acronymes) pour affichage.
   */
  teacherCodes: string[];
  /**
   * Le type de cours (CM, TD, TP).
   */
  type: SlotType;
  /**
   * Indique si le contenu est neutralisé.
   */
  isNeutralized: boolean;
  /**
   * Indique si le slot est une évaluation.
   */
  isEvaluation?: boolean;
  /** Évaluation : tiers temps compris dans la durée (vrai) ou ajouté (faux). */
  isExtraTimeIncluded?: boolean;
  /** Tiers temps saisi à la main, en minutes ; `null` : calculé. */
  extraTimeMinutes?: number | null;
  /**
   * Indique si le cours est en autonomie.
   */
  isAutonomous?: boolean;
  /**
   * Indique si le cours placé est verrouillé : la génération automatique ne le déplace pas.
   */
  isLocked?: boolean;
  /** Cours reporté depuis une autre semaine : seuls son placement et ses salles changent. */
  isPostponedCopy?: boolean;
  /**
   * Indique si le slot est remplacé.
   */
  isReplaced?: boolean;
  /**
   * Identifiants des enseignants.
   */
  teacherIds?: number[];
  /**
   * Identifiant du professeur remplaçant.
   */
  substituteId?: number | null;
  /**
   * Identifiants d'affectation.
   */
  promotionId?: number;
  groupId?: number;
  subgroupId?: number;
  /**
   * Salles assignées. Uniquement pour un cours de l'emploi du temps : un créneau
   * prévisionnel ne réserve pas de salle.
   */
  assigned_rooms?: { id: number; name: string }[];
  /**
   * Salles possibles pour l'enseignement et le type de cours, en lecture seule (#126).
   */
  possibleRoomIds?: number[];
  /**
   * Identifiant de la ligne d'emploi du temps, quand le créneau en vient. Absent pour le
   * calendrier prévisionnel : c'est ce qui distingue les deux, et donc la route appelée à
   * l'enregistrement.
   */
  timetableId?: number;
  /** Cours de l'emploi du temps : heure de début (« HH:MM » ou « HH:MM:SS »), absente en attente. */
  start?: string | null;
  /** Cours de l'emploi du temps : jour, de 0 (lundi) à 5 (samedi). */
  day?: number | null;
}

/**
 * @interface CalendarGroup
 *
 * Représente un groupe dans le calendrier avec ses contenus et sous-groupes.
 */
export interface CalendarGroup {
  id: number;
  /**
   * Nom court ou label affiché pour le groupe.
   */
  name?: string;
  label?: string;
  code?: string;
  /**
   * Les contenus du groupe.
   */
  contents: CalendarContent[];
  /**
   * Les sous-groupes.
   */
  groups?: CalendarGroup[];
  promotionId: number;
  /**
   * Type de groupe correspondant au niveau de granularité (CM, TD, TP).
   */
  type: SlotType;
}

/**
 * @interface CalendarWeek
 *
 * Représente une semaine dans le calendrier.
 */
export interface CalendarWeek {
  /**
   * Identifiant de la semaine.
   */
  id: number;
  /**
   * Le numéro de la semaine.
   */
  week: number;
  /**
   * Les groupes de la semaine.
   */
  groups: CalendarGroup[];
}

/**
 * @type Calendar
 *
 * Représente le calendrier complet.
 */
export type Calendar = CalendarWeek[];
