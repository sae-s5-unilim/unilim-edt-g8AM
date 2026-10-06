import { Module } from '@nestjs/common';
import { StatsController } from './stats.controller';
import { StatsService } from './stats.service';

@Module({
  controllers: [StatsController],
  providers: [StatsService],
  // Le service d'un enseignant se calcule pareil, et vit dans le module « teachers ».
  exports: [StatsService],
})
export class StatsModule {}
