import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param, ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors
} from '@nestjs/common';
import {
  availableTeachersQuerySchema,
  createSlotSchema,
  updateSlotSchema,
  type AvailableTeacher,
  type AvailableTeachersQuery,
  type CreateSlot,
  type Slot,
  type TeachingPlanning,
  type UpdateSlot,
} from '@unilim-edt/shared';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { toImplement } from '../../common/http/not-implemented';
import { FileInterceptor } from '@nestjs/platform-express';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { CalendarService } from './calendar.service';
import 'multer';

/**
 * Calendrier prévisionnel : les créneaux (slots) « telle semaine, tel enseignement, tel public,
 * tel type, telle durée, tels enseignants ». Modèle : `Slot` et `SlotTeacher` dans
 * apps/api/prisma/schema.prisma.
 *
 * Référence : legacy/app/Http/Controllers/Api/CalendarController.php.
 */


@Controller()
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  /** Créneaux d'une semaine, avec leurs enseignants. */
  @Get('weeks/:weekId/slots')
  list(@Param('weekId', IdPipe) weekId: number): Promise<Slot[]> {
    return this.calendar.list(weekId);
  }

  @Get('slots/:id')
  get(@Param('id', IdPipe) id: number): Promise<Slot> {
    return this.calendar.get(id);
  }

  /**
   * Prévisionnel d'un enseignement, semaine par semaine : créneaux, heures prévues et heures
   * restantes par type de cours. Utilisé par l'écran du calendrier prévisionnel.
   */
  @Get('teachings/:id/planning')
  planning(@Param('id', IdPipe) id: number): Promise<TeachingPlanning> {
    return this.calendar.planning(id);
  }

  @Post('slots')
  @Roles('ADMIN')
  create(@Body(new ZodValidationPipe(createSlotSchema)) body: CreateSlot): Promise<Slot> {
    return this.calendar.create(body);
  }

  @Patch('slots/:id')
  @Roles('ADMIN')
  update(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updateSlotSchema)) body: UpdateSlot,
  ): Promise<Slot> {
    return this.calendar.update(id, body);
  }

  @Delete('slots/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.calendar.remove(id);
  }

  /** Vérifie qu'un créneau peut être ajouté (volume horaire restant, enseignants…). */
  @Post('slots/check-availability')
  @Roles('ADMIN')
  checkAvailability(): never {
    return toImplement('Calendrier et EDT');
  }

  /** Enseignants d'une semaine : ce qu'ils ont déjà, et leur disponibilité déclarée. */
  @Get('weeks/:weekId/available-teachers')
  availableTeachers(
    @Param('weekId', IdPipe) weekId: number,
    @Query(new ZodValidationPipe(availableTeachersQuerySchema)) query: AvailableTeachersQuery,
  ): Promise<AvailableTeacher[]> {
    return this.calendar.availableTeachers(weekId, query.teachingId);
  }

  @Post('years/:yearId/slots/csv')
  @UseInterceptors(FileInterceptor('file'))
  async importProvisionalCsv(
    @Param('yearId', ParseIntPipe) yearId: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Aucun fichier CSV fourni.');
    }

    const csvContent = file.buffer.toString('utf-8');
    return this.calendar.importProvisionalFromCsv(yearId, csvContent);
  }
}
