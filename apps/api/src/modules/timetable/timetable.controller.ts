import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  createTimetableEntrySchema,
  listTimetableEntriesQuerySchema,
  placementOptionsQuerySchema,
  updateTimetableEntrySchema,
  type CreateTimetableEntry,
  type ListTimetableEntriesQuery,
  type PlacementOptions,
  type PlacementOptionsQuery,
  type TimetableEntry,
  type UpdateTimetableEntry,
} from '@unilim-edt/shared';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { TimetableService } from './timetable.service';

/**
 * Emploi du temps : les cours placés dans une semaine.
 *
 * Référence : legacy/app/Http/Controllers/Api/TimetableController.php (events, storeOne,
 * updatePlacement). La génération est portée par le module « generations » et le worker solver/.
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

  @Delete('timetable-entries/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.timetable.remove(id);
  }

  /**
   * Plages où un cours peut être déplacé dans une semaine (#58, #164).
   *
   * La grille s'en sert pour peindre en vert les demi-heures sans conflit pendant un
   * glisser-déposer. Elle conseille, elle n'interdit pas : voir le service.
   */
  @Get('weeks/:weekId/placement-options')
  @Roles('ADMIN')
  placementOptions(
    @Param('weekId', IdPipe) weekId: number,
    @Query(new ZodValidationPipe(placementOptionsQuerySchema)) query: PlacementOptionsQuery,
  ): Promise<PlacementOptions> {
    return this.timetable.placementOptions(weekId, query);
  }
}
