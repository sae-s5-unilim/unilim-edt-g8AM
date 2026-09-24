import { Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { toImplement } from '../../common/http/not-implemented';

/**
 * Calendrier prévisionnel : les créneaux (slots) « telle semaine, tel enseignement, tel public,
 * tel type, telle durée, tels enseignants ». Modèle : `Slot` et `SlotTeacher` dans
 * apps/api/prisma/schema.prisma.
 *
 * Toutes les routes sont déclarées ; leur logique reste à écrire. Référence :
 * legacy/app/Http/Controllers/Api/CalendarController.php.
 */
@Controller()
export class CalendarController {
  /** Créneaux d'une semaine, avec leurs enseignants. */
  @Get('weeks/:weekId/slots')
  list(@Param('weekId', IdPipe) _weekId: number): never {
    return toImplement('Calendrier et EDT');
  }

  /**
   * Prévisionnel d'un enseignement, semaine par semaine : créneaux, heures prévues et heures
   * restantes par type de cours, enseignants. Utilisé par l'écran du calendrier prévisionnel.
   * Références : legacy CalendarController::getCalendarData et TeacherTeachingController.
   */
  @Get('teachings/:id/planning')
  planning(@Param('id', IdPipe) _id: number): never {
    return toImplement('Calendrier et EDT');
  }

  @Post('slots')
  @Roles('ADMIN')
  create(): never {
    return toImplement('Calendrier et EDT');
  }

  @Patch('slots/:id')
  @Roles('ADMIN')
  update(@Param('id', IdPipe) _id: number): never {
    return toImplement('Calendrier et EDT');
  }

  @Delete('slots/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  remove(@Param('id', IdPipe) _id: number): never {
    return toImplement('Calendrier et EDT');
  }

  /** Vérifie qu'un créneau peut être ajouté (volume horaire restant, enseignants…). */
  @Post('slots/check-availability')
  @Roles('ADMIN')
  checkAvailability(): never {
    return toImplement('Calendrier et EDT');
  }

  /** Enseignants disponibles une semaine donnée, d'après leurs disponibilités. */
  @Get('weeks/:weekId/available-teachers')
  availableTeachers(@Param('weekId', IdPipe) _weekId: number): never {
    return toImplement('Calendrier et EDT');
  }
}
