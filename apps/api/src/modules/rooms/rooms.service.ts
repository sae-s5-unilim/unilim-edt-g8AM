import { Injectable } from '@nestjs/common';
import type {
  Availability,
  CreateRoom,
  createRoomAvailabilitySchema,
  Room,
  UpdateRoom,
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
    const weekIds =
      input.weekId === null
        ? (
            await this.prisma.week.findMany({
              where: { yearId: input.yearId },
              select: { id: true },
              orderBy: { number: 'asc' },
            })
          ).map((week) => week.id)
        : [input.weekId];

    await this.prisma.roomAvailability.createMany({
      data: weekIds.map((weekId) => ({
        roomId,
        yearId: input.yearId,
        weekId,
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
      },
      orderBy: { weekId: 'asc' },
    });
    return rows.map(toAvailability);
  }

  async removeAvailability(id: number): Promise<void> {
    await this.prisma.roomAvailability.delete({ where: { id } });
  }
}
