import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  teacherHoursQuerySchema,
  yearStatsQuerySchema,
  type TeacherHoursQuery,
  type TeacherHoursRow,
  type YearStats,
  type YearStatsQuery,
} from '@unilim-edt/shared';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { StatsService } from './stats.service';

/**
 * Statistiques et exports. Références : legacy/app/Http/Controllers/StatsController.php et
 * l'export CSV des heures dues (PR #71).
 */
@Controller()
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  /** Occupation des salles, heures par enseignant et par type de cours. */
  @Get('years/:yearId/stats')
  year(
    @Param('yearId', IdPipe) yearId: number,
    @Query(new ZodValidationPipe(yearStatsQuerySchema)) query: YearStatsQuery,
  ): Promise<YearStats> {
    return this.stats.year(yearId, query);
  }

  /**
   * Cours des semaines demandées (`?weekIds=1&weekIds=2`), avec enseignant, type et durée :
   * le front en fait l'export CSV des heures dues.
   */
  @Get('years/:yearId/teacher-hours')
  @Roles('ADMIN', 'SUPERVISOR')
  teacherHours(
    @Param('yearId', IdPipe) yearId: number,
    @Query(new ZodValidationPipe(teacherHoursQuerySchema)) query: TeacherHoursQuery,
  ): Promise<TeacherHoursRow[]> {
    return this.stats.teacherHours(yearId, query.weekIds);
  }
}
