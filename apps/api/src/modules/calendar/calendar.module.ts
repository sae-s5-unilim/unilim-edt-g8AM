import { Module } from '@nestjs/common';
import { CalendarAvailabilityService } from './calendar-availability.service';
import { CalendarController } from './calendar.controller';
import { CalendarService } from './calendar.service';
import { ProvisionalCsvImportService } from './provisional-csv-import.service';

@Module({
  controllers: [CalendarController],
  providers: [CalendarService, CalendarAvailabilityService, ProvisionalCsvImportService],
})
export class CalendarModule {}
