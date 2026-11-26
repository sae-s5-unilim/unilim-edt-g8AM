import { computed, type ComputedRef } from 'vue';
import {
  courseBackground,
  mixWithWhite,
  useCourseTypeColors,
} from '@/composables/useCourseTypeColors';

/** Part de blanc des en-têtes CM, TD, TP : la couleur du type, éclaircie pour le texte. */
const HEADER_WHITE_SHARE = 0.55;

/** Fond des en-têtes de colonnes du prévisionnel, aux couleurs des types de cours. */
export function useHeaderColors(): ComputedRef<Record<'CM' | 'TD' | 'TP', string>> {
  const { colors } = useCourseTypeColors();
  return computed(() => ({
    CM: mixWithWhite(courseBackground(colors.value, 'CM'), HEADER_WHITE_SHARE),
    TD: mixWithWhite(courseBackground(colors.value, 'TD'), HEADER_WHITE_SHARE),
    TP: mixWithWhite(courseBackground(colors.value, 'TP'), HEADER_WHITE_SHARE),
  }));
}
