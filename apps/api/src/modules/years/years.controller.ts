import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { createYearSchema, type Alert, type Week, type Year } from '@unilim-edt/shared';
import type { z } from 'zod';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { toImplement } from '../../common/http/not-implemented';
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

  /**
   * Duplique une année (promotions, groupes, enseignements, enseignants, indisponibilités…)
   * vers une nouvelle année. Référence : legacy/app/Services/YearCloneService.php.
   */
  @Post('years/:yearId/clone')
  @Roles('ADMIN')
  clone(@Param('yearId', IdPipe) _yearId: number): never {
    return toImplement('Référentiels');
  }

  @Get('years/:yearId/weeks')
  weeks(@Param('yearId', IdPipe) yearId: number): Promise<Week[]> {
    return this.years.weeks(yearId);
  }

  @Get('weeks/:weekId')
  week(@Param('weekId', IdPipe) weekId: number): Promise<Week> {
    return this.years.week(weekId);
  }

  @Get('years/:yearId/alerts')
  alerts(@Param('yearId', IdPipe) yearId: number): Promise<Alert[]> {
    return this.years.alerts(yearId);
  }
}
