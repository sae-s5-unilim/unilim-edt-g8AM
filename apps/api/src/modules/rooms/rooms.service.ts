import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable } from '@nestjs/common';
import {
  type Availability,
  type CreateRoom,
  type createRoomAvailabilitySchema,
  findAvailabilityConflict,
  type Room,
  type updateAvailabilitySeriesSchema,
  type UpdateRoom,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { fromTimeOfDay, toAvailability } from '../../common/mappers';
import { PrismaService } from '../../prisma/prisma.service';

const ROOM_FIELDS = {
  id: true,
  name: true,
  seatCapacity: true,
  computerCapacity: true,
  examCapacity: true,
} as const;

@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) {}

  list(): Promise<Room[]> {
    return this.prisma.room.findMany({ select: ROOM_FIELDS, orderBy: { name: 'asc' } });
  }

  get(id: number): Promise<Room> {
    return this.prisma.room.findUniqueOrThrow({ where: { id }, select: ROOM_FIELDS });
  }

  create(data: CreateRoom): Promise<Room> {
    return this.prisma.room.create({ data, select: ROOM_FIELDS });
  }

  update(id: number, data: UpdateRoom): Promise<Room> {
    return this.prisma.room.update({ where: { id }, data, select: ROOM_FIELDS });
  }

  async remove(id: number): Promise<void> {
    await this.prisma.room.delete({ where: { id } });
  }

  /** Disponibilités matérialisées pour une salle et une année. */
  async availabilities(roomId: number, yearId: number): Promise<Availability[]> {
    await this.prisma.room.findUniqueOrThrow({ where: { id: roomId }, select: { id: true } });
    const rows = await this.prisma.roomAvailability.findMany({
      where: { roomId, yearId },
      orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }],
    });
    return rows.map(toAvailability);
  }

  async addAvailability(
    roomId: number,
    input: z.output<typeof createRoomAvailabilitySchema>,
  ): Promise<Availability[]> {
    await this.prisma.room.findUniqueOrThrow({ where: { id: roomId }, select: { id: true } });
    await this.prisma.year.findUniqueOrThrow({ where: { id: input.yearId }, select: { id: true } });

    const isRecurring = input.weekId === null || input.recurrent;
    const seriesId = isRecurring ? (input.seriesId ?? randomUUID()) : null;

    const weekIds =
      isRecurring && input.weekId === null
        ? (
            await this.prisma.week.findMany({
              where: { yearId: input.yearId },
              select: { id: true },
              orderBy: { number: 'asc' },
            })
          ).map((week) => week.id)
        : [input.weekId as number];

    const existing = await this.prisma.roomAvailability.findMany({
      where: { roomId, yearId: input.yearId },
    });
    const existingAvailabilities = existing.map(toAvailability);
    for (const weekId of weekIds) {
      const conflict = findAvailabilityConflict(
        {
          weekId,
          recurrent: isRecurring,
          kind: input.kind,
          weekday: input.weekday,
          startTime: input.startTime,
          endTime: input.endTime,
        },
        existingAvailabilities,
      );
      if (conflict) {
        throw new ConflictException(conflict.reason);
      }
    }

    await this.prisma.roomAvailability.createMany({
      data: weekIds.map((weekId) => ({
        roomId,
        yearId: input.yearId,
        weekId,
        recurrent: isRecurring,
        seriesId,
        kind: input.kind,
        nature: input.nature ?? 'STRICT',
        weekday: input.weekday,
        startTime: fromTimeOfDay(input.startTime),
        endTime: fromTimeOfDay(input.endTime),
      })),
    });

    const rows = await this.prisma.roomAvailability.findMany({
      where: {
        roomId,
        yearId: input.yearId,
        weekId: { in: weekIds },
        kind: input.kind,
        nature: input.nature ?? 'STRICT',
        weekday: input.weekday,
        startTime: fromTimeOfDay(input.startTime),
        endTime: fromTimeOfDay(input.endTime),
        ...(seriesId ? { seriesId } : {}),
      },
      orderBy: { weekId: 'asc' },
    });
    return rows.map(toAvailability);
  }

  async removeAvailability(id: number): Promise<void> {
    await this.prisma.roomAvailability.delete({ where: { id } });
  }

  /**
   * Modifie la ligne d'une seule semaine (exception ponctuelle sur une règle récurrente ou
   * modification d'une règle isolée). La ligne est détachée de sa série récurrente.
   */
  async updateAvailability(
    id: number,
    input: z.output<typeof updateAvailabilitySeriesSchema>,
  ): Promise<Availability> {
    const current = await this.prisma.roomAvailability.findUniqueOrThrow({
      where: { id },
    });
    const others = (
      await this.prisma.roomAvailability.findMany({
        where: { roomId: current.roomId, yearId: current.yearId, id: { not: id } },
      })
    ).map(toAvailability);

    const conflict = findAvailabilityConflict(
      {
        weekId: current.weekId,
        recurrent: false,
        kind: input.kind,
        weekday: input.weekday,
        startTime: input.startTime,
        endTime: input.endTime,
      },
      others,
    );
    if (conflict) {
      throw new ConflictException(conflict.reason);
    }

    const updated = await this.prisma.roomAvailability.update({
      where: { id },
      data: {
        recurrent: false,
        seriesId: null,
        kind: input.kind,
        ...(input.nature ? { nature: input.nature } : {}),
        weekday: input.weekday,
        startTime: fromTimeOfDay(input.startTime),
        endTime: fromTimeOfDay(input.endTime),
      },
    });
    return toAvailability(updated);
  }

  async removeSeries(seriesId: string): Promise<void> {
    await this.prisma.roomAvailability.deleteMany({ where: { seriesId } });
  }

  async updateSeries(
    seriesId: string,
    input: z.output<typeof updateAvailabilitySeriesSchema>,
  ): Promise<Availability[]> {
    // La nouvelle plage ne doit croiser aucune règle des autres séries (ni des règles isolées).
    const seriesRows = await this.prisma.roomAvailability.findMany({ where: { seriesId } });
    const first = seriesRows[0];
    if (first) {
      const others = (
        await this.prisma.roomAvailability.findMany({
          where: { roomId: first.roomId, yearId: first.yearId },
        })
      )
        .filter((row) => row.seriesId !== seriesId)
        .map(toAvailability);
      for (const row of seriesRows) {
        const conflict = findAvailabilityConflict(
          {
            weekId: row.weekId,
            recurrent: true,
            kind: input.kind,
            weekday: input.weekday,
            startTime: input.startTime,
            endTime: input.endTime,
          },
          others,
        );
        if (conflict) {
          throw new ConflictException(conflict.reason);
        }
      }
    }

    await this.prisma.roomAvailability.updateMany({
      where: { seriesId },
      data: {
        kind: input.kind,
        ...(input.nature ? { nature: input.nature } : {}),
        weekday: input.weekday,
        startTime: fromTimeOfDay(input.startTime),
        endTime: fromTimeOfDay(input.endTime),
      },
    });
    const rows = await this.prisma.roomAvailability.findMany({
      where: { seriesId },
      orderBy: { weekId: 'asc' },
    });
    return rows.map(toAvailability);
  }
}
