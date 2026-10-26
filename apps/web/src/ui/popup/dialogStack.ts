import { onScopeDispose, watch, type Ref } from 'vue';

/**
 * Pile des fenêtres ouvertes : Échap ne ferme que celle du dessus (une confirmation « fermer sans
 * enregistrer » peut s'ouvrir par-dessus un formulaire). Partagée par toutes les fenêtres de `ui/popup`.
 */
const stack: symbol[] = [];

export function isTopDialog(id: symbol): boolean {
  return stack[stack.length - 1] === id;
}

/** Inscrit la fenêtre dans la pile tant qu'elle est ouverte, et appelle `onEscape` si elle est au-dessus. */
export function useDialogEscape(isOpen: Ref<boolean>, onEscape: () => void): void {
  const id = Symbol('fenêtre');
  const remove = (): void => {
    const index = stack.indexOf(id);
    if (index !== -1) stack.splice(index, 1);
  };
  const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && isTopDialog(id)) {
      event.stopPropagation();
      onEscape();
    }
  };
  watch(
    isOpen,
    (open) => {
      remove();
      if (open) {
        stack.push(id);
        document.addEventListener('keydown', onKeydown);
      } else {
        document.removeEventListener('keydown', onKeydown);
      }
    },
    { immediate: true },
  );
  onScopeDispose(() => {
    remove();
    document.removeEventListener('keydown', onKeydown);
  });
}
