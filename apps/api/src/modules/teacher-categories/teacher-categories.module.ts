import { Module } from '@nestjs/common';
import { TeacherCategoriesController } from './teacher-categories.controller';
import { TeacherCategoriesService } from './teacher-categories.service';

@Module({
  controllers: [TeacherCategoriesController],
  providers: [TeacherCategoriesService],
})
export class TeacherCategoriesModule {}
