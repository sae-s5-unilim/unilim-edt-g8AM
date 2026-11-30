import { Module } from '@nestjs/common';
import { GenerationCancelService } from './generation-cancel.service';
import { GenerationCheckService } from './generation-check.service';
import { GenerationsController } from './generations.controller';
import { GenerationsService } from './generations.service';

@Module({
  controllers: [GenerationsController],
  providers: [GenerationsService, GenerationCheckService, GenerationCancelService],
})
export class GenerationsModule {}
