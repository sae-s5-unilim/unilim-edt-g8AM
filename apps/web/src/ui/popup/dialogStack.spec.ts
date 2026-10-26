import { effectScope, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDialogEscape } from './dialogStack';

/** Les tests du front tournent sans navigateur : un `document` réduit à un EventTarget suffit. */
const pressEscape = (): void => {
  document.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Escape' }));
};

describe('useDialogEscape', () => {
  beforeEach(() => vi.stubGlobal('document', new EventTarget()));
  afterEach(() => vi.unstubAllGlobals());

  it('Échap ne ferme que la fenêtre du dessus', async () => {
    const form = { open: ref(true), close: vi.fn() };
    const confirm = { open: ref(false), close: vi.fn() };
    const scope = effectScope();
    scope.run(() => {
      useDialogEscape(form.open, form.close);
      useDialogEscape(confirm.open, confirm.close);
    });

    pressEscape();
    expect(form.close).toHaveBeenCalledTimes(1);

    // La confirmation s'ouvre par-dessus le formulaire : c'est elle qui reçoit Échap.
    confirm.open.value = true;
    await nextTick();
    pressEscape();
    expect(confirm.close).toHaveBeenCalledTimes(1);
    expect(form.close).toHaveBeenCalledTimes(1);

    // Refermée, la main revient au formulaire.
    confirm.open.value = false;
    await nextTick();
    pressEscape();
    expect(form.close).toHaveBeenCalledTimes(2);
    scope.stop();
  });

  it('une fenêtre fermée ou démontée n’écoute plus', async () => {
    const open = ref(true);
    const close = vi.fn();
    const scope = effectScope();
    scope.run(() => useDialogEscape(open, close));
    open.value = false;
    await nextTick();
    pressEscape();
    open.value = true;
    await nextTick();
    scope.stop();
    pressEscape();
    expect(close).not.toHaveBeenCalled();
  });
});
