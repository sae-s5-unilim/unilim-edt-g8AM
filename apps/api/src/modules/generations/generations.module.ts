import { Module } from '@nestjs/common';
import { GenerationCheckService } from './generation-check.service';
import { GenerationsController } from './generations.controller';
import { GenerationsService } from './generations.service';

@Module({
  controllers: [GenerationsController],
  providers: [GenerationsService, GenerationCheckService],
})
export class GenerationsModule {}
