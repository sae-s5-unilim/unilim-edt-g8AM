import { Module } from '@nestjs/common';
import { PlacementContextService } from './placement-context.service';
import { TimetableAudienceService } from './timetable-audience.service';
import { TimetableController } from './timetable.controller';
import { TimetableService } from './timetable.service';

@Module({
  controllers: [TimetableController],
  providers: [TimetableService, PlacementContextService, TimetableAudienceService],
})
export class TimetableModule {}
