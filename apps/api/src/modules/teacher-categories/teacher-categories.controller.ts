import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import {
  teacherCategoryInputSchema,
  type TeacherCategory,
  type TeacherCategoryInput,
} from '@unilim-edt/shared';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { TeacherCategoriesService } from './teacher-categories.service';

/** Catégories de personnel (Configurations) : tout le monde les lit, l'administrateur les règle. */
@Controller('teacher-categories')
export class TeacherCategoriesController {
  constructor(private readonly categories: TeacherCategoriesService) {}

  @Get()
  list(): Promise<TeacherCategory[]> {
    return this.categories.list();
  }

  @Post()
  @Roles('ADMIN')
  create(
    @Body(new ZodValidationPipe(teacherCategoryInputSchema)) body: TeacherCategoryInput,
  ): Promise<TeacherCategory> {
    return this.categories.create(body);
  }

  @Put(':id')
  @Roles('ADMIN')
  update(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(teacherCategoryInputSchema)) body: TeacherCategoryInput,
  ): Promise<TeacherCategory> {
    return this.categories.update(id, body);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @HttpCode(204)
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.categories.remove(id);
  }
}
