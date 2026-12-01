import { describe, expect, it } from 'vitest';
import { hasRunningGeneration, isGenerationBusy, runningBatchIds } from './activeGeneration';

describe('hasRunningGeneration', () => {
  it('répond non sans génération', () => {
    expect(hasRunningGeneration([])).toBe(false);
  });

  it('répond oui quand une génération est en cours', () => {
    expect(hasRunningGeneration([{ status: 'DONE' }, { status: 'RUNNING' }])).toBe(true);
  });

  it("ne compte pas une demande en attente : sans solveur, elle n'avance jamais", () => {
    expect(hasRunningGeneration([{ status: 'PENDING' }])).toBe(false);
  });

  it('ne compte pas les générations terminées ou échouées', () => {
    expect(hasRunningGeneration([{ status: 'DONE' }, { status: 'FAILED' }])).toBe(false);
  });
});

describe('isGenerationBusy', () => {
  it('bloque pendant une génération lancée depuis la page', () => {
    expect(
      isGenerationBusy({ canGenerate: true, followingLocally: true, runningOnServer: false }),
    ).toBe(true);
  });

  it('bloque pendant une génération en cours sur le serveur', () => {
    expect(
      isGenerationBusy({ canGenerate: true, followingLocally: false, runningOnServer: true }),
    ).toBe(true);
  });

  it('ne bloque pas sans génération en cours', () => {
    expect(
      isGenerationBusy({ canGenerate: true, followingLocally: false, runningOnServer: false }),
    ).toBe(false);
  });

  it('ne bloque jamais qui ne peut pas générer', () => {
    expect(
      isGenerationBusy({ canGenerate: false, followingLocally: true, runningOnServer: true }),
    ).toBe(false);
  });
});

describe('runningBatchIds', () => {
  it('donne les lancements dont une demande tourne, une seule fois chacun', () => {
    expect(
      runningBatchIds([
        { status: 'DONE', batchId: 'a' },
        { status: 'RUNNING', batchId: 'a' },
        { status: 'RUNNING', batchId: 'a' },
        { status: 'PENDING', batchId: 'b' },
        { status: 'CANCELLED', batchId: 'c' },
      ]),
    ).toEqual(['a']);
  });

  it('ignore une demande ancienne, sans lancement', () => {
    expect(runningBatchIds([{ status: 'RUNNING', batchId: null }])).toEqual([]);
  });
});
