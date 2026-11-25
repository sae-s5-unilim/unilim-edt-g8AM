import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import {
  createTeachingSchema,
  setTeachingRoomsSchema,
  setTeachingTeachersSchema,
  updateTeachingSchema,
  type SetTeachingRooms,
  type SetTeachingTeachers,
  type TeacherTeachingAssignment,
  type Teaching,
  type TeachingRoom,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { TeachingLinksService } from './teaching-links.service';
import { TeachingsService } from './teachings.service';

@Controller()
export class TeachingsController {
  constructor(
    private readonly teachings: TeachingsService,
    private readonly links: TeachingLinksService,
  ) {}

  @Get('years/:yearId/teachings')
  list(@Param('yearId', IdPipe) yearId: number): Promise<Teaching[]> {
    return this.teachings.list(yearId);
  }

  @Get('years/:yearId/teacher-teachings')
  allAssignments(@Param('yearId', IdPipe) yearId: number): Promise<TeacherTeachingAssignment[]> {
    return this.links.allYearAssignments(yearId);
  }

  @Post('years/:yearId/teachings')
  @Roles('ADMIN')
  create(
    @Param('yearId', IdPipe) yearId: number,
    @Body(new ZodValidationPipe(createTeachingSchema)) body: z.output<typeof createTeachingSchema>,
  ): Promise<Teaching> {
    return this.teachings.create(yearId, body);
  }

  @Get('teachings/:id')
  get(@Param('id', IdPipe) id: number): Promise<Teaching> {
    return this.teachings.get(id);
  }

  @Patch('teachings/:id')
  @Roles('ADMIN')
  update(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updateTeachingSchema)) body: z.output<typeof updateTeachingSchema>,
  ): Promise<Teaching> {
    return this.teachings.update(id, body);
  }

  @Delete('teachings/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.teachings.remove(id);
  }

  /** Salles possibles par type de cours. */
  @Get('teachings/:id/rooms')
  rooms(@Param('id', IdPipe) id: number): Promise<TeachingRoom[]> {
    return this.links.rooms(id);
  }

  @Put('teachings/:id/rooms')
  @Roles('ADMIN')
  setRooms(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(setTeachingRoomsSchema)) body: SetTeachingRooms,
  ): Promise<TeachingRoom[]> {
    return this.links.setRooms(id, body);
  }

  @Get('teachings/:id/teachers')
  teachers(@Param('id', IdPipe) id: number): Promise<TeacherTeachingAssignment[]> {
    return this.links.teachers(id);
  }

  @Put('teachings/:id/teachers')
  @Roles('ADMIN')
  setTeachers(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(setTeachingTeachersSchema)) body: SetTeachingTeachers,
  ): Promise<TeacherTeachingAssignment[]> {
    return this.links.setTeachers(id, body);
  }
}
