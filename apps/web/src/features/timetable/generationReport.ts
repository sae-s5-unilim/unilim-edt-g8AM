import type { CourseType } from '@unilim-edt/shared';
import type { EdtEvent } from '@/types/models/edt';

/** Cours que la génération n'a pas pu placer, tel que le solveur le décrit. */
export interface UnplacedCourse {
  /** Créneau prévisionnel du cours : c'est lui qui relie l'erreur à sa carte en attente. */
  slotId: number | null;
  promoLabel: string;
  courseCode: string | null;
  group: string | null;
  courseType: CourseType | null;
}

/**
 * Une erreur de génération. `slotInfo` et `reason` sont les textes affichés en repli ; `course`
 * n'existe que pour un cours non placé (les erreurs de sélection, de promotion ou de solveur n'en
 * ont pas).
 */
export interface GenerationErrorItem {
  slotInfo: string;
  reason: string;
  course?: UnplacedCourse;
}

export interface GenerationError {
  count: number;
  items: GenerationErrorItem[];
  /** Cours placés par la génération ; absent quand elle n'a pas abouti (solveur absent…). */
  placed?: number;
}

export type ReportAction = 'edit' | 'show' | 'postpone';

/** Ce que l'écran permet en ce moment, indépendamment du cours. */
export interface ReportPermissions {
  /** La zone d'attente peut s'afficher (rôle et vue le permettent). */
  canShowWaitingZone: boolean;
  /** La fenêtre de modification d'un cours est accessible. */
  canEdit: boolean;
  /** Le sélecteur « Reporter à la semaine… » existe (rôle, autres semaines). */
  canPostpone: boolean;
}

export interface CourseRow {
  key: string;
  label: string;
  reason: string;
  /** Carte de la zone d'attente qui correspond au cours, ou null. */
  event: EdtEvent | null;
  actions: ReportAction[];
  /** Pourquoi aucune action n'est proposée ; null quand il y en a. */
  unavailableReason: string | null;
}

export interface GeneralRow {
  key: string;
  label: string;
  reason: string;
}

export interface GenerationReport {
  title: string;
  generalRows: GeneralRow[];
  courseRows: CourseRow[];
  /** Pastilles « placés » et « non placés » : seulement quand la génération a abouti. */
  placedBadge: string | null;
  unplacedBadge: string | null;
}

export const NO_CARD_REASON =
  "Ce cours n'est pas dans la zone d'attente affichée : choisissez sa promotion ou son groupe, ou il a déjà été placé.";
export const NO_ACTION_REASON = "Aucune action possible sur ce cours depuis l'écran actuel.";

const plural = (count: number, singular: string, pluralForm: string): string =>
  `${count} ${count > 1 ? pluralForm : singular}`;

/** Trigrammes des enseignants d'un cours, vides pour un cours en autonomie. */
const teacherAcronyms = (event: EdtEvent): string[] =>
  event.is_autonomous
    ? []
    : event.teachers
        .map((teacher) => teacher.user?.acronym ?? teacher.code ?? '')
        .filter((acronym) => acronym !== '');

/**
 * « [A1] Intitulé · TD G1 · ABC, DEF » : le cours nommé comme dans la zone d'attente. Sans carte
 * correspondante, on garde le texte de l'erreur.
 */
export function courseLabel(item: GenerationErrorItem, event: EdtEvent | null): string {
  if (!event || !item.course) return item.slotInfo;
  const title = event.teaching?.title ?? item.course.courseCode ?? 'Sans titre';
  const audience = event.subgroup?.name ?? event.group?.name ?? item.course.group ?? '';
  const type = event.type ?? item.course.courseType ?? '';
  const parts = [`[${item.course.promoLabel}] ${title}`];
  const typeAndAudience = [type, audience].filter((part) => part !== '').join(' ');
  if (typeAndAudience) parts.push(typeAndAudience);
  const acronyms = teacherAcronyms(event);
  if (acronyms.length > 0) parts.push(acronyms.join(', '));
  return parts.join(' · ');
}

/** Actions qui marchent vraiment pour ce cours : une carte est nécessaire pour chacune. */
export function availableActions(
  event: EdtEvent | null,
  permissions: ReportPermissions,
): ReportAction[] {
  if (!event || !permissions.canShowWaitingZone) return [];
  const actions: ReportAction[] = [];
  // Un cours reporté (la référence) est gelé tant que sa copie existe.
  if (permissions.canEdit && event.postponement?.role !== 'REFERENCE') actions.push('edit');
  actions.push('show');
  if (permissions.canPostpone && !event.postponement) actions.push('postpone');
  return actions;
}

/**
 * Lignes du panneau de génération : les erreurs générales d'abord, puis un cours non placé par
 * ligne, relié à sa carte de la zone d'attente par son créneau prévisionnel.
 */
export function buildGenerationReport(
  error: GenerationError,
  stagedEvents: EdtEvent[],
  permissions: ReportPermissions,
): GenerationReport | null {
  const bySlot = new Map<number, EdtEvent>();
  for (const event of stagedEvents) {
    if (event.slot_id != null) bySlot.set(event.slot_id, event);
  }

  const generalRows: GeneralRow[] = [];
  const courseRows: CourseRow[] = [];
  error.items.forEach((item, index) => {
    if (!item.course) {
      generalRows.push({ key: `general-${index}`, label: item.slotInfo, reason: item.reason });
      return;
    }
    const slotId = item.course.slotId;
    const event = slotId != null ? (bySlot.get(slotId) ?? null) : null;
    const actions = availableActions(event, permissions);
    courseRows.push({
      key: slotId != null ? `slot-${slotId}` : `course-${index}`,
      label: courseLabel(item, event),
      reason: item.reason,
      event,
      actions,
      unavailableReason: actions.length > 0 ? null : event ? NO_ACTION_REASON : NO_CARD_REASON,
    });
  });

  if (courseRows.length === 0 && generalRows.length === 0) return null;

  const unplaced = courseRows.length;
  const title =
    unplaced > 0
      ? `Génération : ${plural(unplaced, 'cours non placé', 'cours non placés')}`
      : `Génération : ${plural(generalRows.length, 'erreur', 'erreurs')}`;
  const finished = error.placed !== undefined;

  return {
    title,
    generalRows,
    courseRows,
    placedBadge: finished ? plural(error.placed ?? 0, 'placé', 'placés') : null,
    unplacedBadge: finished ? plural(unplaced, 'non placé', 'non placés') : null,
  };
}
