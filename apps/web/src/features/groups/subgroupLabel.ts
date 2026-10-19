import { computed } from 'vue';
import { useLabelsStore } from '@/stores/labelsStore';

/** Libellé par défaut du troisième niveau de la hiérarchie (promotion > groupe > demi-groupe). */
const SUBGROUP_LABEL = 'Demi-groupe';

export interface SubgroupWords {
  /** Le libellé tel qu'il est configuré (« Demi-groupe »), comme le titre de la colonne. */
  title: string;
  /** Le libellé au pluriel (« Demi-groupes »), pour l'onglet de la page. */
  plural: string;
  /** Le libellé en minuscules, pour l'insérer dans une phrase (« demi-groupe »). */
  lower: string;
  /** Le libellé du champ « Nom du … » des formulaires. */
  nameFieldLabel: string;
  /** L'erreur d'un nom vide. */
  emptyNameMessage: string;
}

/**
 * Construit les mots de l'écran à partir du libellé configurable.
 *
 * Le pluriel ajoute un « s » et les phrases supposent un nom masculin (« du », « un ») : suffisant
 * pour « Demi-groupe » et « Sous-groupe », à revoir si un libellé féminin est un jour proposé.
 */
export function subgroupWords(label: string): SubgroupWords {
  const isAcronym = label === label.toUpperCase();
  const lower = isAcronym ? label : label.charAt(0).toLowerCase() + label.slice(1);
  return {
    title: label,
    plural: label.endsWith('s') ? label : `${label}s`,
    lower,
    nameFieldLabel: `Nom du ${lower}`,
    emptyNameMessage: `Le nom du ${lower} ne peut pas être vide`,
  };
}

/** Les mots du demi-groupe, avec le libellé configuré dans les libellés personnalisables. */
export function useSubgroupWords() {
  const labelsStore = useLabelsStore();
  return computed(() => subgroupWords(labelsStore.getLabel(SUBGROUP_LABEL)));
}
