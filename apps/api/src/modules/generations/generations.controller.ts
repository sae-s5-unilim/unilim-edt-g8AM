import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  createGenerationSchema,
  type CreateGeneration,
  type Generation,
  type GenerationConstraint,
} from '@unilim-edt/shared';
import { Me, type CurrentUser } from '../../common/auth/current-user';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { GenerationsService } from './generations.service';

/**
 * Génération des emplois du temps. L'API ne résout rien : elle dépose une demande que le
 * worker `solver/` traite, et répond aussitôt. Voir solver/README.md.
 */
@Controller()
export class GenerationsController {
  constructor(private readonly generations: GenerationsService) {}

  /** Contraintes et préférences proposées à l'utilisateur avant de lancer une génération. */
  @Get('generation/constraints')
  constraints(): readonly GenerationConstraint[] {
    return this.generations.constraints();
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
