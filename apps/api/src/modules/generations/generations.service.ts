import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable, UnprocessableEntityException } from '@nestjs/common';
import {
  defaultGenerationConstraints,
  defaultGenerationParameters,
  generationConstraintsSchema,
  generationErrorSchema,
  generationParametersSchema,
  GENERATION_CONSTRAINTS,
  type CreateGeneration,
  type Generation,
  type GenerationConstraint,
} from '@unilim-edt/shared';
import type { Generation as GenerationRow } from '../../generated/prisma/client';
import { assertWeekNotCompleted } from '../../common/week-completion';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Seule une génération réellement en cours empêche d'en relancer une : deux résolutions qui
 * écrivent le même emploi du temps se marcheraient dessus.
 *
 * Une demande restée en attente, elle, ne bloque rien : si aucun worker ne tourne, elle
 * attendrait indéfiniment et interdirait toute nouvelle tentative. Une nouvelle demande la
 * remplace.
 */
const REPLACED = 'Demande remplacée par une nouvelle.';

export function toGeneration(row: GenerationRow): Generation {
  // Les erreurs sont écrites par le worker : si leur forme change sans que l'API suive, mieux
  // vaut une liste vide qu'une page en erreur.
  const errors = row.errors === null ? null : generationErrorSchema.array().safeParse(row.errors);
  // Même raison pour les contraintes : une demande enregistrée avant l'ajout d'une contrainte
  // n'a pas toutes les clés, et l'historique entier ne doit pas tomber pour autant. On complète
  // avec les valeurs par défaut plutôt que de refuser la ligne.
  const defaults = defaultGenerationConstraints();
  const constraints = generationConstraintsSchema.safeParse({
    ...defaults,
    ...(row.constraints as Record<string, unknown> | null),
  });
  // Pareil pour les réglages numériques : une demande plus ancienne n'a pas de `parameters`
  const defaultParameters = defaultGenerationParameters();
  const parameters = generationParametersSchema.safeParse({
    ...defaultParameters,
    ...(row.parameters as Record<string, unknown> | null),
  });
  return {
    id: row.id,
    batchId: row.batchId,
    weekId: row.weekId,
    promotionId: row.promotionId,
    fromScratch: row.fromScratch,
    constraints: constraints.success ? constraints.data : defaults,
    parameters: parameters.success ? parameters.data : defaultParameters,
    status: row.status,
    errors: errors === null ? null : errors.success ? errors.data : [],

    placedCount: row.placedCount,
    failureReason: row.failureReason,
    solverStatus: row.solverStatus ?? null,
    solverStatusLabel: row.solverStatusLabel ?? null,
    durationSeconds: row.durationSeconds ?? null,
    objectiveValue: row.objectiveValue ?? null,
    preferenceScores: (row.preferenceScores as Generation['preferenceScores']) ?? null,
    createdAt: row.createdAt.toISOString(),
    startedAt: row.startedAt?.toISOString() ?? null,
    finishedAt: row.finishedAt?.toISOString() ?? null,
  };
}

@Injectable()
export class GenerationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Contraintes et préférences proposées dans l'écran de génération. */
  constraints(): readonly GenerationConstraint[] {
    return GENERATION_CONSTRAINTS;
  }

  /**
   * Dépose une demande de génération. Rien n'est résolu ici : le worker `solver/` prend le
   * relais, l'écran suit l'avancement avec `get`.
   */
  async create(input: CreateGeneration, requestedById: number | null): Promise<Generation> {
    // Une génération efface et réécrit les cours non verrouillés : refusée sur une semaine réalisée
    await assertWeekNotCompleted(this.prisma, input.weekId);

    const [week, promotion] = await Promise.all([
      this.prisma.week.findUniqueOrThrow({
        where: { id: input.weekId },
        select: { id: true, yearId: true },
      }),
      this.prisma.promotion.findUniqueOrThrow({
        where: { id: input.promotionId },
        select: { id: true, yearId: true },
      }),
    ]);

    if (week.yearId !== promotion.yearId) {
      throw new UnprocessableEntityException(
        "La promotion et la semaine n'appartiennent pas à la même année.",
      );
    }

    const running = await this.prisma.generation.findFirst({
      where: { weekId: input.weekId, promotionId: input.promotionId, status: 'RUNNING' },
      select: { id: true },
    });
    if (running) {
      throw new ConflictException(
        `Une génération est en cours pour cette semaine et cette promotion (n° ${running.id}).`,
      );
    }

    // Les demandes que personne n'a prises laissent la place à celle-ci.
    await this.prisma.generation.updateMany({
      where: { weekId: input.weekId, promotionId: input.promotionId, status: 'PENDING' },
      data: { status: 'FAILED', failureReason: REPLACED, finishedAt: new Date() },
    });

    const row = await this.prisma.generation.create({
      data: {
        weekId: input.weekId,
        promotionId: input.promotionId,
        fromScratch: input.fromScratch,
        constraints: input.constraints ?? defaultGenerationConstraints(),
        parameters: { ...defaultGenerationParameters(), ...input.parameters },
        requestedById,
        // Sans lancement précisé, la demande est annulable seule
        batchId: input.batchId ?? randomUUID(),
      },
    });
    return toGeneration(row);
  }

  async get(id: number): Promise<Generation> {
    return toGeneration(await this.prisma.generation.findUniqueOrThrow({ where: { id } }));
  }

  /** Historique des générations d'une semaine, la plus récente en premier. */
  async listForWeek(weekId: number): Promise<Generation[]> {
    const rows = await this.prisma.generation.findMany({
      where: { weekId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toGeneration);
  }
}
