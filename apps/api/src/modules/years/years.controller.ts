import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import {
  cloneYearSchema,
  createYearSchema,
  updateWeekSchema,
  updateYearSchema,
  type Alert,
  type UpdateWeek,
  type UpdateYear,
  type Week,
  type Year,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { YearsService } from './years.service';

@Controller()
export class YearsController {
  constructor(private readonly years: YearsService) {}

  @Get('years')
  list(): Promise<Year[]> {
    return this.years.list();
  }

  @Get('years/:yearId')
  get(@Param('yearId', IdPipe) yearId: number): Promise<Year> {
    return this.years.get(yearId);
  }

  @Post('years')
  @Roles('ADMIN')
  create(
    @Body(new ZodValidationPipe(createYearSchema)) body: z.output<typeof createYearSchema>,
  ): Promise<Year> {
    return this.years.create(body);
  }

  /** Modifie une année : nom, date de rentrée, zone scolaire ou pause déjeuner (lue par l'API et le solveur). */
  @Patch('years/:yearId')
  @Roles('ADMIN')
  update(
    @Param('yearId', IdPipe) yearId: number,
    @Body(new ZodValidationPipe(updateYearSchema)) body: UpdateYear,
  ): Promise<Year> {
    return this.years.update(yearId, body);
  }

  /**
   * Duplique une année (promotions, groupes, enseignements, enseignants, indisponibilités…)
   * vers une nouvelle année.
   */
  @Post('years/:yearId/clone')
  @Roles('ADMIN')
  clone(
    @Param('yearId', IdPipe) yearId: number,
    @Body(new ZodValidationPipe(cloneYearSchema)) body: z.output<typeof cloneYearSchema>,
  ): Promise<Year> {
    return this.years.clone(yearId, body.name, body.startDate, body.schoolZone);
  }

  @Get('years/:yearId/weeks')
  weeks(@Param('yearId', IdPipe) yearId: number): Promise<Week[]> {
    return this.years.weeks(yearId);
  }

  @Get('weeks/:weekId')
  week(@Param('weekId', IdPipe) weekId: number): Promise<Week> {
    return this.years.week(weekId);
  }

  /**
   * Marque une semaine comme réalisée, ou la rouvre (#547). Tant qu'elle est réalisée, son emploi du
   * temps ne se modifie plus et l'export des heures dues la compte. Se bascule à volonté.
   */
  @Patch('weeks/:weekId')
  @Roles('ADMIN')
  setCompleted(
    @Param('weekId', IdPipe) weekId: number,
    @Body(new ZodValidationPipe(updateWeekSchema)) body: UpdateWeek,
  ): Promise<Week> {
    return this.years.setWeekCompleted(weekId, body);
  }

  @Get('years/:yearId/alerts')
  alerts(@Param('yearId', IdPipe) yearId: number): Promise<Alert[]> {
    return this.years.alerts(yearId);
  }
}
