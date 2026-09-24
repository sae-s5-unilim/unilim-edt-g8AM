import { Controller, Get, Param } from '@nestjs/common';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { toImplement } from '../../common/http/not-implemented';

/**
 * Statistiques et exports. Références : legacy/app/Http/Controllers/StatsController.php et
 * l'export CSV des heures dues (PR #71).
 */
@Controller()
export class StatsController {
  /** Occupation des salles, heures par enseignant et par type de cours. */
  @Get('years/:yearId/stats')
  stats(@Param('yearId', IdPipe) _yearId: number): never {
    return toImplement('Calendrier et EDT');
  }

  /**
   * Cours des semaines demandées (`?weekIds=1&weekIds=2`), avec enseignant, type et durée :
   * le front en fait l'export CSV des heures dues.
   */
  @Get('years/:yearId/teacher-hours')
  @Roles('ADMIN', 'SUPERVISOR')
  teacherHoursCsv(@Param('yearId', IdPipe) _yearId: number): never {
    return toImplement('Calendrier et EDT');
  }
}
