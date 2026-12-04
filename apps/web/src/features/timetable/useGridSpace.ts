import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';
import type { GridSpace } from './displaySizes';

/**
 * Place disponible pour les cours, tenue à jour quand l'écran ou la page changent. Elle est mesurée
 * autour de la zone des cours (`data-grid-area`) : titre, légende, en-têtes et colonnes des groupes
 * peuvent donc changer de taille.
 */
export function useGridSpace(wrapper: Ref<HTMLElement | null>): Ref<GridSpace | null> {
  const space = ref<GridSpace | null>(null);
  let observer: ResizeObserver | null = null;

  const measure = () => {
    const element = wrapper.value;
    const area = element?.querySelector('[data-grid-area]')?.getBoundingClientRect();
    if (!element || !area) return;
    const bounds = element.getBoundingClientRect();
    const card = (element.closest('section') ?? element).getBoundingClientRect();
    const before = area.left - bounds.left + element.scrollLeft;
    const after = Number.parseFloat(getComputedStyle(element).paddingRight) || 0;
    space.value = {
      width: element.clientWidth - before - after,
      height: window.innerHeight - (area.top - card.top),
    };
  };

  // La grille n'existe pas tant que la semaine n'a pas de cours.
  const observe = (element: HTMLElement | null) => {
    observer?.disconnect();
    if (!element) return;
    observer = new ResizeObserver(measure);
    observer.observe(element);
    const card = element.closest('section');
    if (card) observer.observe(card);
    measure();
  };

  onMounted(() => window.addEventListener('resize', measure));
  watch(wrapper, observe, { flush: 'post' });
  onBeforeUnmount(() => {
    window.removeEventListener('resize', measure);
    observer?.disconnect();
  });

  return space;
}
