import { Module } from '@nestjs/common';
import { HoursOwedService } from './hours-owed.service';
import { HoursOwedController } from './hours-owed.controller';

@Module({
  controllers: [HoursOwedController],
  providers: [HoursOwedService],
})
export class HoursOwedModule {}
