import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import {
  createHolidaySchema,
  syncHolidaysSchema,
  updateHolidaySchema,
  type Holiday,
  type SyncHolidays,
  type Week,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { HolidaysSyncService } from './holidays-sync.service';
import { HolidaysService } from './holidays.service';
import { WeekDatingService } from './week-dating.service';

@Controller()
export class HolidaysController {
  constructor(
    private readonly holidays: HolidaysService,
    private readonly holidaysSync: HolidaysSyncService,
    private readonly weekDating: WeekDatingService,
  ) {}

  @Get('years/:yearId/holidays')
  list(@Param('yearId', IdPipe) yearId: number): Promise<Holiday[]> {
    return this.holidays.list(yearId);
  }

  @Post('years/:yearId/holidays')
  @Roles('ADMIN')
  create(
    @Param('yearId', IdPipe) yearId: number,
    @Body(new ZodValidationPipe(createHolidaySchema)) body: z.output<typeof createHolidaySchema>,
  ): Promise<Holiday> {
    return this.holidays.create(yearId, body);
  }

  @Patch('holidays/:id')
  @Roles('ADMIN')
  update(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updateHolidaySchema)) body: z.output<typeof updateHolidaySchema>,
  ): Promise<Holiday> {
    return this.holidays.update(id, body);
  }

  @Delete('holidays/:id')
  @Roles('ADMIN')
  delete(@Param('id', IdPipe) id: number): Promise<void> {
    return this.holidays.delete(id);
  }

  @Post('years/:yearId/holidays/sync')
  @Roles('ADMIN')
  sync(
    @Param('yearId', IdPipe) yearId: number,
    @Body(new ZodValidationPipe(syncHolidaysSchema)) body: SyncHolidays,
  ): Promise<{ message: string; count: number; holidays: Holiday[] }> {
    return this.holidaysSync.syncOfficialHolidays(yearId, body.zone);
  }

  @Post('years/:yearId/recalculate-weeks')
  @Roles('ADMIN')
  recalculateWeeks(@Param('yearId', IdPipe) yearId: number): Promise<Week[]> {
    return this.weekDating.recalculateWeeks(yearId);
  }
}
