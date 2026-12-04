import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  createTimetableEntrySchema,
  listTimetableEntriesQuerySchema,
  placementOptionsQuerySchema,
  postponeTimetableEntrySchema,
  updateTimetableEntrySchema,
  weekEntryCountsQuerySchema,
  type AbsentTeacherEntry,
  type CreateTimetableEntry,
  type ListTimetableEntriesQuery,
  type PlacementOptionsQuery,
  type PlacementOptionsResponse,
  type PostponeTimetableEntry,
  type TimetableEntry,
  type UpdateTimetableEntry,
  type WaitingCounts,
  type WeekEntryCount,
  type WeekEntryCountsQuery,
} from '@unilim-edt/shared';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { TimetableService } from './timetable.service';

/**
 * Emploi du temps : les cours placés dans une semaine. La génération est portée par le module
 * « generations » et le worker solver/.
 */
@Controller()
export class TimetableController {
  constructor(private readonly timetable: TimetableService) {}

  /** `GET /api/timetable-entries?weekId=3&groupId=12` */
  @Get('timetable-entries')
  list(
    @Query(new ZodValidationPipe(listTimetableEntriesQuerySchema))
    query: ListTimetableEntriesQuery,
  ): Promise<TimetableEntry[]> {
    return this.timetable.list(query);
  }

  @Get('timetable-entries/:id')
  get(@Param('id', IdPipe) id: number): Promise<TimetableEntry> {
    return this.timetable.get(id);
  }

  /** Ajoute un cours à la main dans l'emploi du temps d'une semaine. */
  @Post('weeks/:weekId/timetable-entries')
  @Roles('ADMIN')
  create(
    @Param('weekId', IdPipe) weekId: number,
    @Body(new ZodValidationPipe(createTimetableEntrySchema)) body: CreateTimetableEntry,
  ): Promise<TimetableEntry> {
    return this.timetable.create(weekId, body);
  }

  /** Déplace un cours (jour, heure, salles, enseignants). */
  @Patch('timetable-entries/:id')
  @Roles('ADMIN')
  update(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updateTimetableEntrySchema)) body: UpdateTimetableEntry,
  ): Promise<TimetableEntry> {
    return this.timetable.update(id, body);
  }

  /** Duplique un cours et le met dans la zone d'attente. */
  @Post('/timetable-entries/:id/duplicate')
  @Roles('ADMIN')
  duplicate(@Param('id', IdPipe) id: number): Promise<TimetableEntry> {
    return this.timetable.duplicate(id);
  }

  /** Casse un TD en autonomie sans enseignant en TP (un par sous-groupe actif). */
  @Post('/timetable-entries/:id/split')
  @Roles('ADMIN')
  splitToTp(@Param('id', IdPipe) id: number): Promise<TimetableEntry[]> {
    return this.timetable.splitToTp(id);
  }

  /** Reporte un cours en attente à une autre semaine : copie en attente, original gelé. */
  @Post('/timetable-entries/:id/postpone')
  @Roles('ADMIN')
  postpone(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(postponeTimetableEntrySchema)) body: PostponeTimetableEntry,
  ): Promise<TimetableEntry> {
    return this.timetable.postpone(id, body.weekId);
  }

  @Delete('timetable-entries/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.timetable.remove(id);
  }

  /** Nombre de cours en attente d'une semaine, par public : alimente les pastilles du sélecteur. */
  @Get('weeks/:weekId/waiting-counts')
  waitingCounts(@Param('weekId', IdPipe) weekId: number): Promise<WaitingCounts> {
    return this.timetable.waitingCounts(weekId);
  }

  /** Cours posés alors qu'un de leurs enseignants est indisponible. */
  @Roles('ADMIN')
  @Get('weeks/:weekId/absent-teachers')
  absentTeachers(@Param('weekId', IdPipe) weekId: number): Promise<AbsentTeacherEntry[]> {
    return this.timetable.absentTeachers(weekId);
  }

  /** Cours posés et en attente d'une promotion, pour chaque semaine de l'année. */
  @Get('years/:yearId/week-entry-counts')
  weekEntryCounts(
    @Param('yearId', IdPipe) yearId: number,
    @Query(new ZodValidationPipe(weekEntryCountsQuerySchema)) query: WeekEntryCountsQuery,
  ): Promise<WeekEntryCount[]> {
    return this.timetable.weekEntryCounts(yearId, query.promotionId);
  }

  /** Plages où un cours peut être déplacé dans une semaine (#58). */
  @Get('weeks/:weekId/placement-options')
  placementOptions(
    @Param('weekId', IdPipe) weekId: number,
    @Query(new ZodValidationPipe(placementOptionsQuerySchema)) query: PlacementOptionsQuery,
  ): Promise<PlacementOptionsResponse> {
    return this.timetable.placementOptions(weekId, query.timetableId);
  }
}
