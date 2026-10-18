import { onBeforeUnmount, onMounted } from 'vue';

/** Épaisseur, en pixels, de la zone qui déclenche le défilement près d'un bord de la fenêtre. */
export const EDGE_PX = 100;
/** Défilement maximal par image, atteint au bord de la fenêtre ou au-delà. */
export const MAX_SPEED_PX = 24;
/**
 * Sans nouvel événement de glisser pendant ce délai, le défilement s'arrête : si le cours glissé
 * disparaît de la page, le navigateur n'envoie pas toujours `dragend`.
 */
const IDLE_STOP_MS = 1000;

/**
 * Défilement par image : 0 hors des zones, négatif près du haut, positif près du bas. Plus le
 * curseur est proche du bord (ou au-delà), plus il est rapide.
 */
export function scrollSpeed(
  pointer: number,
  start: number,
  end: number,
  edge = EDGE_PX,
  max = MAX_SPEED_PX,
): number {
  const nearStart = (edge - (pointer - start)) / edge;
  const nearEnd = (edge - (end - pointer)) / edge;
  // Dans une zone plus petite que deux bords, le plus proche l'emporte.
  if (nearStart > 0 && nearStart >= nearEnd) return -Math.round(max * Math.min(nearStart, 1));
  if (nearEnd > 0) return Math.round(max * Math.min(nearEnd, 1));
  return 0;
}

/**
 * Le conteneur qui défile verticalement, le plus à l'extérieur : celui de la page (ici le
 * `<main>` de la mise en page), pas une liste intérieure comme la zone d'attente.
 */
export function outermostScrollableAncestor(from: Element | null): HTMLElement | null {
  let found: HTMLElement | null = null;
  for (let element = from; element; element = element.parentElement) {
    const { overflowY } = getComputedStyle(element);
    if (/(auto|scroll)/.test(overflowY) && element.scrollHeight > element.clientHeight) {
      found = element as HTMLElement;
    }
  }
  return found;
}

/**
 * Fait défiler la page quand on glisse un élément près du haut ou du bas de la fenêtre.
 *
 * Le défilement automatique du navigateur est trop discret : la page défile dans le `<main>` de
 * la mise en page, qui occupe toute la fenêtre, et la zone sensible tient dans les quelques
 * pixels du bord. Ici la zone fait `EDGE_PX` de haut et la vitesse suit la distance au bord.
 */
export function useDragAutoScroll(): void {
  let frame = 0;
  let pointerY = 0;
  let lastEvent = 0;
  let scroller: HTMLElement | null = null;

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const step = () => {
    if (performance.now() - lastEvent > IDLE_STOP_MS) {
      stop();
      return;
    }
    const element = scroller ?? (document.scrollingElement as HTMLElement | null);
    if (element) {
      const rect = scroller ? scroller.getBoundingClientRect() : null;
      const top = Math.max(0, rect?.top ?? 0);
      const bottom = Math.min(window.innerHeight, rect?.bottom ?? window.innerHeight);
      element.scrollTop += scrollSpeed(pointerY, top, bottom);
    }
    frame = requestAnimationFrame(step);
  };

  const onDragOver = (event: DragEvent) => {
    pointerY = event.clientY;
    lastEvent = performance.now();
    scroller = outermostScrollableAncestor(event.target as Element | null);
    if (!frame) frame = requestAnimationFrame(step);
  };

  onMounted(() => {
    // En phase de capture : un `stopPropagation` dans une grille ne doit pas nous priver des événements.
    document.addEventListener('dragover', onDragOver, true);
    document.addEventListener('dragend', stop, true);
    document.addEventListener('drop', stop, true);
    window.addEventListener('blur', stop);
  });

  onBeforeUnmount(() => {
    stop();
    document.removeEventListener('dragover', onDragOver, true);
    document.removeEventListener('dragend', stop, true);
    document.removeEventListener('drop', stop, true);
    window.removeEventListener('blur', stop);
  });
}
