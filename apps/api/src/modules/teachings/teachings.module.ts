import { Module } from '@nestjs/common';
import { TeachingLinksService } from './teaching-links.service';
import { TeachingsController } from './teachings.controller';
import { TeachingsService } from './teachings.service';

@Module({
  controllers: [TeachingsController],
  providers: [TeachingsService, TeachingLinksService],
})
export class TeachingsModule {}
