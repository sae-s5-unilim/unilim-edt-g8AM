import { Module } from '@nestjs/common';
import { StatsModule } from '../stats/stats.module';
import { TeachersController } from './teachers.controller';
import { TeachersService } from './teachers.service';

@Module({
  imports: [StatsModule],
  controllers: [TeachersController],
  providers: [TeachersService],
})
export class TeachersModule {}
