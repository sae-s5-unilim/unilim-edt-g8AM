import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  createGenerationSchema,
  generationBatchIdSchema,
  generationCheckQuerySchema,
  type CreateGeneration,
  type Generation,
  type GenerationCheck,
  type GenerationCheckQuery,
  type GenerationConstraint,
} from '@unilim-edt/shared';
import { Me, type CurrentUser } from '../../common/auth/current-user';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { GenerationCancelService } from './generation-cancel.service';
import { GenerationCheckService } from './generation-check.service';
import { GenerationsService } from './generations.service';

/**
 * Génération des emplois du temps. L'API ne résout rien : elle dépose une demande que le
 * worker `solver/` traite, et répond aussitôt. Voir solver/README.md.
 */
@Controller()
export class GenerationsController {
  constructor(
    private readonly generations: GenerationsService,
    private readonly generationCheck: GenerationCheckService,
    private readonly generationCancel: GenerationCancelService,
  ) {}

  /** Contraintes et préférences proposées à l'utilisateur avant de lancer une génération. */
  @Get('generation/constraints')
  constraints(): readonly GenerationConstraint[] {
    return this.generations.constraints();
  }

  /**
   * `GET /api/weeks/:weekId/generation-check?promotionIds=1,2` : à consulter avant de générer.
   * Signale les cours du prévisionnel des semaines passées sans cours placé ni reporté, et les
   * groupes qui n'ont pas le même volume horaire. Ne bloque rien : l'écran avertit.
   */
  @Get('weeks/:weekId/generation-check')
  check(
    @Param('weekId', IdPipe) weekId: number,
    @Query(new ZodValidationPipe(generationCheckQuerySchema)) query: GenerationCheckQuery,
  ): Promise<GenerationCheck> {
    return this.generationCheck.check(weekId, query.promotionIds);
  }

  /** Demande une génération. Répond 202 : le travail commence après la réponse. */
  @Post('generations')
  @Roles('ADMIN')
  @HttpCode(202)
  create(
    @Body(new ZodValidationPipe(createGenerationSchema)) body: CreateGeneration,
    @Me() me: CurrentUser,
  ): Promise<Generation> {
    return this.generations.create(body, me.id);
  }

  /**
   * Annule un lancement (les demandes d'un même clic sur « Générer ») : le solveur s'arrête et
   * l'emploi du temps redevient celui d'avant. 409 si tout est déjà terminé.
   */
  @Post('generations/batches/:batchId/cancel')
  @Roles('ADMIN')
  @HttpCode(200)
  cancelBatch(
    @Param('batchId', new ZodValidationPipe(generationBatchIdSchema)) batchId: string,
  ): Promise<Generation[]> {
    return this.generationCancel.cancelBatch(batchId);
  }

  /** État d'une demande : en attente, en cours, terminée ou échouée. */
  @Get('generations/:id')
  get(@Param('id', IdPipe) id: number): Promise<Generation> {
    return this.generations.get(id);
  }

  /** `GET /api/generations?weekId=12` : historique d'une semaine, le plus récent en premier. */
  @Get('generations')
  list(@Query('weekId', IdPipe) weekId: number): Promise<Generation[]> {
    return this.generations.listForWeek(weekId);
  }
}
