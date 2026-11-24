import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import {
  createAvailabilitySchema,
  createServiceAdjustmentSchema,
  createTeacherSchema,
  deleteServiceAdjustmentSchema,
  setTeacherTeachingsSchema,
  updateAvailabilitySeriesSchema,
  updateTeacherSchema,
  type Availability,
  type CreateServiceAdjustment,
  type CreateTeacher,
  type DeleteServiceAdjustment,
  type ServiceAdjustment,
  type SetTeacherTeachings,
  type Teacher,
  type TeacherService,
  type TeacherTeachingAssignment,
  type UpdateTeacher,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { Me, type CurrentUser } from '../../common/auth/current-user';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { StatsService } from '../stats/stats.service';
import { ServiceAdjustmentsService } from './service-adjustments.service';
import { TeachersService } from './teachers.service';

@Controller()
export class TeachersController {
  constructor(
    private readonly teachers: TeachersService,
    private readonly stats: StatsService,
    private readonly adjustments: ServiceAdjustmentsService,
  ) {}

  @Get('years/:yearId/teachers')
  list(@Param('yearId', IdPipe) yearId: number): Promise<Teacher[]> {
    return this.teachers.list(yearId);
  }

  /** Retrouve l'enseignant associé à un compte utilisateur pour une année donnée. */
  @Get('years/:yearId/teachers/user/:userId')
  byUser(
    @Param('yearId', IdPipe) yearId: number,
    @Param('userId', IdPipe) userId: number,
  ): Promise<Teacher> {
    return this.teachers.byUser(yearId, userId);
  }

  /** Renvoie la liste des identifiants des semaines où cet enseignant a des cours posés. */
  @Get('years/:yearId/teachers/:teacherId/active-weeks')
  activeWeeks(
    @Param('yearId', IdPipe) yearId: number,
    @Param('teacherId', IdPipe) teacherId: number,
  ): Promise<number[]> {
    return this.teachers.getActiveWeekIds(yearId, teacherId);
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

  /** Liste des enseignements affectés à un enseignant avec leurs types de cours et heures. */
  @Get('teachers/:id/teachings')
  teachings(@Param('id', IdPipe) id: number): Promise<TeacherTeachingAssignment[]> {
    return this.teachers.teachings(id);
  }

  /** Met à jour les enseignements affectés à un enseignant. */
  @Put('teachers/:id/teachings')
  @Roles('ADMIN')
  setTeachings(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(setTeacherTeachingsSchema)) body: SetTeacherTeachings,
  ): Promise<TeacherTeachingAssignment[]> {
    return this.teachers.setTeachings(id, body.assignments);
  }

  @Delete('teachers/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.teachers.remove(id);
  }

  /** Ajustements des heures dues de l'année ; un lecteur ne lit que les siens. */
  @Get('teachers/:id/service-adjustments')
  serviceAdjustments(
    @Param('id', IdPipe) id: number,
    @Me() me: CurrentUser,
  ): Promise<ServiceAdjustment[]> {
    return this.adjustments.list(id, me);
  }

  @Post('teachers/:id/service-adjustments')
  @Roles('ADMIN')
  addServiceAdjustment(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(createServiceAdjustmentSchema)) body: CreateServiceAdjustment,
    @Me() me: CurrentUser,
  ): Promise<ServiceAdjustment> {
    return this.adjustments.create(id, body, me);
  }

  /** Supprime un ajustement en gardant sa trace : la raison de la suppression est obligatoire. */
  @Delete('service-adjustments/:id')
  @Roles('ADMIN')
  removeServiceAdjustment(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(deleteServiceAdjustmentSchema)) body: DeleteServiceAdjustment,
    @Me() me: CurrentUser,
  ): Promise<ServiceAdjustment> {
    return this.adjustments.remove(id, body, me);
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
  ): Promise<Availability[]> {
    return this.teachers.addAvailability(id, body);
  }

  @Delete('teacher-availabilities/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  removeAvailability(@Param('id', IdPipe) id: number): Promise<void> {
    return this.teachers.removeAvailability(id);
  }

  @Delete('teacher-availabilities/series/:seriesId')
  @Roles('ADMIN')
  @HttpCode(204)
  removeSeries(@Param('seriesId') seriesId: string): Promise<void> {
    return this.teachers.removeSeries(seriesId);
  }

  @Patch('teacher-availabilities/series/:seriesId')
  @Roles('ADMIN')
  updateSeries(
    @Param('seriesId') seriesId: string,
    @Body(new ZodValidationPipe(updateAvailabilitySeriesSchema))
    body: z.output<typeof updateAvailabilitySeriesSchema>,
  ): Promise<Availability[]> {
    return this.teachers.updateSeries(seriesId, body);
  }

  /**
   * Service d'un enseignant : ses enseignements et ses heures prévues par type de cours
   * (écran « Enseignants / Enseignements »).
   */
  @Get('teachers/:id/service')
  service(@Param('id', IdPipe) id: number): Promise<TeacherService> {
    return this.stats.teacherService(id);
  }
}
