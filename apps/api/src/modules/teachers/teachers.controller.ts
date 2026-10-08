import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  createAvailabilitySchema,
  createTeacherSchema,
  updateTeacherSchema,
  type Availability,
  type CreateTeacher,
  type UpdateTeacher,
  type Teacher,
  type TeacherService,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { StatsService } from '../stats/stats.service';
import { TeachersService } from './teachers.service';

@Controller()
export class TeachersController {
  constructor(
    private readonly teachers: TeachersService,
    private readonly stats: StatsService,
  ) {}

  @Get('years/:yearId/teachers')
  list(@Param('yearId', IdPipe) yearId: number): Promise<Teacher[]> {
    return this.teachers.list(yearId);
  }

  /** Fait enseigner un utilisateur existant sur une année. */
  @Post('years/:yearId/teachers')
  @Roles('ADMIN')
  create(
    @Param('yearId', IdPipe) yearId: number,
    @Body(new ZodValidationPipe(createTeacherSchema)) body: CreateTeacher,
  ): Promise<Teacher> {
    return this.teachers.create(yearId, body);
  }

  @Get('teachers/:id')
  get(@Param('id', IdPipe) id: number): Promise<Teacher> {
    return this.teachers.get(id);
  }

  @Patch('teachers/:id')
  @Roles('ADMIN')
  update(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updateTeacherSchema)) body: UpdateTeacher,
  ): Promise<Teacher> {
    return this.teachers.update(id, body);
  }

  @Delete('teachers/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.teachers.remove(id);
  }

  @Get('teachers/:id/availabilities')
  availabilities(@Param('id', IdPipe) id: number): Promise<Availability[]> {
    return this.teachers.availabilities(id);
  }

  @Post('teachers/:id/availabilities')
  @Roles('ADMIN')
  addAvailability(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(createAvailabilitySchema))
    body: z.output<typeof createAvailabilitySchema>,
  ): Promise<Availability> {
    return this.teachers.addAvailability(id, body);
  }

  @Delete('teacher-availabilities/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  removeAvailability(@Param('id', IdPipe) id: number): Promise<void> {
    return this.teachers.removeAvailability(id);
  }

  /**
   * Service d'un enseignant : ses enseignements et ses heures prévues par type de cours
   * (écran « Enseignants / Enseignements »). Référence :
   * legacy/app/Http/Controllers/Api/TeacherTeachingController.php.
   */
  @Get('teachers/:id/service')
  service(@Param('id', IdPipe) id: number): Promise<TeacherService> {
    return this.stats.teacherService(id);
  }
}
