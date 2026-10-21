import { AxiosError, type AxiosResponse } from 'axios';
import { PLACEMENT_CONFIRMATION_MESSAGE } from '@unilim-edt/shared';
import { describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { useConfirmPlacement } from './useConfirmPlacement';

/** Réponse de l'API pour un placement à confirmer (enseignant indisponible). */
const toConfirm = (): AxiosError => {
  const response = {
    status: 409,
    data: {
      statusCode: 409,
      error: 'Conflict',
      message: PLACEMENT_CONFIRMATION_MESSAGE,
      details: [{ path: 'startTime', message: 'JDU est indisponible à ce moment.' }],
    },
  } as unknown as AxiosResponse;
  return new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, response);
};

describe('useConfirmPlacement', () => {
  it('enregistre directement un placement sans règle à confirmer', async () => {
    const { saveWithConfirmation, reasons } = useConfirmPlacement();
    const save = vi.fn().mockResolvedValue(undefined);

    expect(await saveWithConfirmation(save)).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(false);
    expect(reasons.value).toBeNull();
  });

  it('demande confirmation, puis renvoie le placement forcé quand on confirme', async () => {
    const { saveWithConfirmation, reasons, confirm } = useConfirmPlacement();
    const save = vi.fn().mockRejectedValueOnce(toConfirm()).mockResolvedValueOnce(undefined);

    const saving = saveWithConfirmation(save);
    await vi.waitFor(() => expect(reasons.value).toEqual(['JDU est indisponible à ce moment.']));
    confirm();

    expect(await saving).toBe(true);
    expect(save).toHaveBeenLastCalledWith(true);
    expect(reasons.value).toBeNull();
  });

  it('n’enregistre rien quand on renonce', async () => {
    const { saveWithConfirmation, reasons, cancel } = useConfirmPlacement();
    const save = vi.fn().mockRejectedValueOnce(toConfirm());

    const saving = saveWithConfirmation(save);
    await vi.waitFor(() => expect(reasons.value).not.toBeNull());
    cancel();
    await nextTick();

    expect(await saving).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('relance toute autre erreur sans rien demander', async () => {
    const { saveWithConfirmation, reasons } = useConfirmPlacement();
    const refused = new Error('Créneau refusé');

    await expect(saveWithConfirmation(vi.fn().mockRejectedValue(refused))).rejects.toBe(refused);
    expect(reasons.value).toBeNull();
  });
});
