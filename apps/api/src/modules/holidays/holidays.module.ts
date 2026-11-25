import { Module } from '@nestjs/common';
import { HolidaysController } from './holidays.controller';
import { HolidaysSyncService } from './holidays-sync.service';
import { HolidaysService } from './holidays.service';
import { OfficialCalendarClient } from './official-calendar.client';
import { WeekDatingService } from './week-dating.service';

@Module({
  controllers: [HolidaysController],
  providers: [HolidaysService, HolidaysSyncService, OfficialCalendarClient, WeekDatingService],
  exports: [HolidaysSyncService, WeekDatingService],
})
export class HolidaysModule {}
