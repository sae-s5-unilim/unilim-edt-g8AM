import { Module } from '@nestjs/common';
import { HolidaysModule } from '../holidays/holidays.module';
import { YearsController } from './years.controller';
import { YearsService } from './years.service';

@Module({
  imports: [HolidaysModule],
  controllers: [YearsController],
  providers: [YearsService],
  exports: [YearsService],
})
export class YearsModule {}
