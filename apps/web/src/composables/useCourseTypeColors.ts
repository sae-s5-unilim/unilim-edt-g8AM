/**
 * Couleurs des types de cours, les mêmes sur tous les écrans : grilles de l'emploi du temps, légende,
 * zone d'attente, calendrier prévisionnel. Elles viennent de `/course-type-styles` (réglables) ; le
 * thème donne les valeurs par défaut, et la couleur de la SAÉ, que l'API ne connaît pas.
 *
 * La liste est demandée une fois et partagée : le prévisionnel affiche des centaines de créneaux.
 */

import { ref, type Ref } from 'vue';
import { themeColors } from '@/css/theme';
import { getSlotTypes } from '@/services/displayService';

const DEFAULT_COLORS: Record<string, string> = {
  CM: themeColors.course.cm,
  TD: themeColors.course.td,
  TP: themeColors.course.tp,
  SAE: themeColors.course.sae,
};

/** Couleur d'un type inconnu. */
const UNKNOWN_COLOR = '#e5e7eb';

/**
 * Clé de couleur d'un cours : son type (CM par défaut), ou SAE quand l'intitulé est celui d'une SAÉ
 * (« SAE 1.01 », « SAÉ 1.02 »), quel que soit le type enregistré.
 */
export function courseColorKey(type: string | null | undefined, teachingTitle?: string): string {
  const title = teachingTitle?.toUpperCase() ?? '';
  if (title.startsWith('SAE') || title.includes('SAÉ')) {
    return 'SAE';
  }
  return type || 'CM';
}

/** Fond d'un cours : la couleur de son type, ou celle des évaluations, qui la remplace. */
export function courseBackground(
  colors: Record<string, string>,
  key: string,
  isEvaluation = false,
): string {
  if (isEvaluation) {
    return themeColors.course.evaluation;
  }
  return colors[key] ?? DEFAULT_COLORS[key] ?? UNKNOWN_COLOR;
}

/** Couleur « #RRGGBB » mélangée à du blanc : 0 la garde telle quelle, 1 donne du blanc. */
export function mixWithWhite(color: string, whiteShare: number): string {
  const value = Number.parseInt(color.replace('#', ''), 16);
  const channels = [value >> 16, (value >> 8) & 0xff, value & 0xff];
  return `#${channels
    .map((channel) =>
      Math.round(channel + (255 - channel) * whiteShare)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

const colors = ref<Record<string, string>>({ ...DEFAULT_COLORS });
let request: Promise<void> | null = null;

function loadColors(): Promise<void> {
  request ??= getSlotTypes()
    .then((types) => {
      colors.value = {
        ...DEFAULT_COLORS,
        ...Object.fromEntries(types.map((type) => [type.acronym, type.color])),
      };
    })
    .catch((error: unknown) => {
      // Les couleurs du thème restent affichées ; la demande sera refaite au prochain écran.
      console.error('Erreur lors du chargement des couleurs des types de cours :', error);
      request = null;
    });
  return request;
}

/** Couleurs par type (clé : CM, TD, TP, SAE), chargées au premier appel. */
export function useCourseTypeColors(): { colors: Ref<Record<string, string>> } {
  void loadColors();
  return { colors };
}

/** Pour les tests : oublie les couleurs chargées. */
export function resetCourseTypeColors(): void {
  colors.value = { ...DEFAULT_COLORS };
  request = null;
}
