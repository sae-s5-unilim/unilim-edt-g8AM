import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  availableTeachersQuerySchema,
  checkAvailabilitySchema,
  createSlotSchema,
  updateSlotSchema,
  type AvailabilityConflicts,
  type AvailableTeacher,
  type AvailableTeachersQuery,
  type CheckAvailability,
  type CreateSlot,
  type Slot,
  type TeachingPlanning,
  type UpdateSlot,
} from '@unilim-edt/shared';
import { FileInterceptor } from '@nestjs/platform-express';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { CalendarAvailabilityService } from './calendar-availability.service';
import { CalendarService } from './calendar.service';
import {
  ProvisionalCsvImportService,
  type ProvisionalImportResult,
} from './provisional-csv-import.service';
import type {} from 'multer';

/**
 * Calendrier prévisionnel : les créneaux (slots) « telle semaine, tel enseignement, tel public,
 * tel type, telle durée, tels enseignants ». Modèle : `Slot` et `SlotTeacher` dans
 * apps/api/prisma/schema.prisma.
 */

@Controller()
export class CalendarController {
  constructor(
    private readonly calendar: CalendarService,
    private readonly availability: CalendarAvailabilityService,
    private readonly csvImport: ProvisionalCsvImportService,
  ) {}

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

  /**
   * Enseignants et salles déjà pris sur un horaire (#169).
   *
   * Avertit, n'interdit pas : la base accepte volontairement deux cours au même moment.
   */
  @Post('slots/check-availability')
  @Roles('ADMIN')
  @HttpCode(200)
  checkAvailability(
    @Body(new ZodValidationPipe(checkAvailabilitySchema)) body: CheckAvailability,
  ): Promise<AvailabilityConflicts> {
    return this.availability.checkAvailability(body);
  }

  /** Enseignants d'une semaine : ce qu'ils ont déjà, et leur disponibilité déclarée. */
  @Get('weeks/:weekId/available-teachers')
  availableTeachers(
    @Param('weekId', IdPipe) weekId: number,
    @Query(new ZodValidationPipe(availableTeachersQuerySchema)) query: AvailableTeachersQuery,
  ): Promise<AvailableTeacher[]> {
    return this.availability.availableTeachers(weekId, query.teachingId);
  }

  /**
   * Importe le prévisionnel d'une année depuis un CSV (champ `file`) : remplace les créneaux des
   * semaines présentes dans le fichier, crée les semaines et les matières manquantes.
   */
  @Post('years/:yearId/slots/csv')
  @Roles('ADMIN')
  @UseInterceptors(FileInterceptor('file'))
  async importProvisionalCsv(
    @Param('yearId', IdPipe) yearId: number,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<ProvisionalImportResult> {
    if (!file) {
      throw new BadRequestException('Aucun fichier CSV fourni.');
    }

    const csvContent = file.buffer.toString('utf-8');
    return this.csvImport.importProvisionalFromCsv(yearId, csvContent);
  }
}
