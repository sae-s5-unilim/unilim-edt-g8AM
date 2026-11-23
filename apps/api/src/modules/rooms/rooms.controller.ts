import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  createRoomAvailabilitySchema,
  createRoomSchema,
  updateAvailabilitySeriesSchema,
  updateRoomSchema,
  type Availability,
  type CreateRoom,
  type Room,
  type UpdateRoom,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { RoomsService } from './rooms.service';

@Controller()
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  @Get('rooms')
  list(): Promise<Room[]> {
    return this.rooms.list();
  }

  @Get('rooms/:id')
  get(@Param('id', IdPipe) id: number): Promise<Room> {
    return this.rooms.get(id);
  }

  @Post('rooms')
  @Roles('ADMIN')
  create(@Body(new ZodValidationPipe(createRoomSchema)) body: CreateRoom): Promise<Room> {
    return this.rooms.create(body);
  }

  @Patch('rooms/:id')
  @Roles('ADMIN')
  update(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updateRoomSchema)) body: UpdateRoom,
  ): Promise<Room> {
    return this.rooms.update(id, body);
  }

  @Delete('rooms/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  remove(@Param('id', IdPipe) id: number): Promise<void> {
    return this.rooms.remove(id);
  }

  /** `GET /api/rooms/:id/availabilities?yearId=1` */
  @Get('rooms/:id/availabilities')
  availabilities(
    @Param('id', IdPipe) id: number,
    @Query('yearId', IdPipe) yearId: number,
  ): Promise<Availability[]> {
    return this.rooms.availabilities(id, yearId);
  }

  @Post('rooms/:id/availabilities')
  @Roles('ADMIN')
  addAvailability(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(createRoomAvailabilitySchema))
    body: z.output<typeof createRoomAvailabilitySchema>,
  ): Promise<Availability[]> {
    return this.rooms.addAvailability(id, body);
  }

  @Delete('room-availabilities/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  removeAvailability(@Param('id', IdPipe) id: number): Promise<void> {
    return this.rooms.removeAvailability(id);
  }

  @Patch('room-availabilities/:id')
  @Roles('ADMIN')
  updateAvailability(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updateAvailabilitySeriesSchema))
    body: z.output<typeof updateAvailabilitySeriesSchema>,
  ): Promise<Availability> {
    return this.rooms.updateAvailability(id, body);
  }

  @Delete('room-availabilities/series/:seriesId')
  @Roles('ADMIN')
  @HttpCode(204)
  removeSeries(@Param('seriesId') seriesId: string): Promise<void> {
    return this.rooms.removeSeries(seriesId);
  }

  @Patch('room-availabilities/series/:seriesId')
  @Roles('ADMIN')
  updateSeries(
    @Param('seriesId') seriesId: string,
    @Body(new ZodValidationPipe(updateAvailabilitySeriesSchema))
    body: z.output<typeof updateAvailabilitySeriesSchema>,
  ): Promise<Availability[]> {
    return this.rooms.updateSeries(seriesId, body);
  }
}
