import { onBeforeUnmount, onMounted } from 'vue';

/**
 * Message qui disparaît seul. `hold` le garde affiché (souris dessus, focus dedans) et `release`
 * relance le délai en entier.
 */
export function useAutoDismiss(durationMs: number, dismiss: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const hold = () => clearTimeout(timer);
  const release = () => {
    clearTimeout(timer);
    timer = setTimeout(dismiss, durationMs);
  };

  onMounted(release);
  onBeforeUnmount(hold);

  return { hold, release };
}
