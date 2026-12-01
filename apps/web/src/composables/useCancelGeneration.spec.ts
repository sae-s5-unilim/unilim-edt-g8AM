import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCancelGeneration } from './useCancelGeneration';
import { cancelGenerationBatch } from '@/services/timetableService';

vi.mock('@/services/timetableService', () => ({ cancelGenerationBatch: vi.fn() }));

const cancelBatch = vi.mocked(cancelGenerationBatch);

describe('useCancelGeneration', () => {
  beforeEach(() => {
    cancelBatch.mockReset();
    cancelBatch.mockResolvedValue();
  });

  it('n’annule rien tant que la confirmation n’est pas donnée', async () => {
    const cancellation = useCancelGeneration();

    cancellation.ask(['a']);
    cancellation.dismiss();

    expect(await cancellation.confirm()).toBe(false);
    expect(cancelBatch).not.toHaveBeenCalled();
  });

  it('annule chaque lancement confirmé', async () => {
    const cancellation = useCancelGeneration();
    cancellation.ask(['a', 'b']);

    expect(await cancellation.confirm()).toBe(true);

    expect(cancelBatch.mock.calls).toEqual([['a'], ['b']]);
    expect(cancellation.toConfirm.value).toBeNull();
    expect(cancellation.cancelling.value).toBe(false);
  });

  it('garde le message quand l’annulation est refusée', async () => {
    cancelBatch.mockRejectedValue(new Error('déjà terminée'));
    const cancellation = useCancelGeneration();
    cancellation.ask(['a']);

    expect(await cancellation.confirm()).toBe(false);

    expect(cancellation.error.value).not.toBeNull();
    expect(cancellation.cancelling.value).toBe(false);
  });

  it('ne demande rien sans lancement', () => {
    const cancellation = useCancelGeneration();
    cancellation.ask([]);

    expect(cancellation.toConfirm.value).toBeNull();
  });
});
