import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue';
import type { GridSpace } from './displaySizes';

/** Largeur de l'élément et hauteur de la fenêtre, tenues à jour quand elles changent. */
export function useGridSpace(element: Ref<HTMLElement | null>): Ref<GridSpace | null> {
  const space = ref<GridSpace | null>(null);
  let observer: ResizeObserver | null = null;

  const measure = () => {
    if (!element.value) return;
    space.value = { width: element.value.clientWidth, height: window.innerHeight };
  };

  onMounted(() => {
    measure();
    window.addEventListener('resize', measure);
    if (element.value) {
      observer = new ResizeObserver(measure);
      observer.observe(element.value);
    }
  });

  onBeforeUnmount(() => {
    window.removeEventListener('resize', measure);
    observer?.disconnect();
  });

  return space;
}
