import { BadRequestException } from '@nestjs/common';
import { erreurTiersTemps, type CoursTiersTemps } from '@unilim-edt/shared';

/** Refuse (400) un tiers temps saisi à la main qui ne tient pas dans la durée de l'évaluation. */
export function assertTiersTemps(durationMinutes: number, cours: CoursTiersTemps): void {
  const erreur = erreurTiersTemps(durationMinutes, cours);
  if (erreur) {
    throw new BadRequestException(erreur);
  }
}

/**
 * Valeurs du tiers temps après une modification : celles envoyées, sinon celles en base. Sert à
 * revérifier la saisie à la main quand la durée, la nature ou le tiers temps change.
 */
export function tiersTempsApres(
  current: CoursTiersTemps & { durationMinutes: number },
  input: {
    durationMinutes?: number;
    isEvaluation?: boolean;
    isExtraTimeIncluded?: boolean;
    extraTimeMinutes?: number | null;
  },
): { durationMinutes: number; cours: CoursTiersTemps } {
  return {
    durationMinutes: input.durationMinutes ?? current.durationMinutes,
    cours: {
      isEvaluation: input.isEvaluation ?? current.isEvaluation,
      isExtraTimeIncluded: input.isExtraTimeIncluded ?? current.isExtraTimeIncluded,
      extraTimeMinutes:
        input.extraTimeMinutes === undefined ? current.extraTimeMinutes : input.extraTimeMinutes,
    },
  };
}

/** Vrai si la modification touche à ce qui fixe le tiers temps. */
export function touchesTiersTemps(input: {
  durationMinutes?: number;
  isEvaluation?: boolean;
  isExtraTimeIncluded?: boolean;
  extraTimeMinutes?: number | null;
}): boolean {
  return (
    input.durationMinutes !== undefined ||
    input.isEvaluation !== undefined ||
    input.isExtraTimeIncluded !== undefined ||
    input.extraTimeMinutes !== undefined
  );
}
