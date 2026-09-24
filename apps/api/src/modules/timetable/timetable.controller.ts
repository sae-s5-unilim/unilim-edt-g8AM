import { Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { toImplement } from '../../common/http/not-implemented';

/**
 * Emploi du temps : cours placés (`TimetableEntry`) et génération par le solveur.
 *
 * Références : legacy/app/Http/Controllers/Api/TimetableController.php (placement, affichage)
 * La génération est portée par le module « generations » et le worker solver/.
 */
@Controller()
export class TimetableController {
  /** `GET /api/timetable-entries?weekId=3&promotionId=1` */
  @Get('timetable-entries')
  list(): never {
    return toImplement('Calendrier et EDT');
  }

  /** Ajoute un cours à la main dans l'emploi du temps d'une semaine. */
  @Post('weeks/:weekId/timetable-entries')
  @Roles('ADMIN')
  create(@Param('weekId', IdPipe) _weekId: number): never {
    return toImplement('Calendrier et EDT');
  }

  /** Déplace un cours (jour, heure, salles, enseignants). */
  @Patch('timetable-entries/:id')
  @Roles('ADMIN')
  update(@Param('id', IdPipe) _id: number): never {
    return toImplement('Calendrier et EDT');
  }

  @Delete('timetable-entries/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  remove(@Param('id', IdPipe) _id: number): never {
    return toImplement('Calendrier et EDT');
  }

  /** Plages où un cours peut être déplacé dans une semaine (#58). */
  @Get('weeks/:weekId/placement-options')
  placementOptions(@Param('weekId', IdPipe) _weekId: number): never {
    return toImplement('Calendrier et EDT');
  }
}
