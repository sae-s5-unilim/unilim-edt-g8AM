import { Module } from '@nestjs/common';
import { StatsModule } from '../stats/stats.module';
import { ServiceAdjustmentsService } from './service-adjustments.service';
import { TeachersController } from './teachers.controller';
import { TeachersService } from './teachers.service';

@Module({
  imports: [StatsModule],
  controllers: [TeachersController],
  providers: [TeachersService, ServiceAdjustmentsService],
})
export class TeachersModule {}
