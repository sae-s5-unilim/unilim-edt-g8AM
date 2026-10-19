import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service';
import { TimetableService } from './timetable.service';

const time = (value: string): Date => new Date(`1970-01-01T${value}:00.000Z`);

/**
 * Semaine de test : le TD du groupe A est posé lundi à 10:00 pendant 1 h, et un CM de la
 * promotion occupe le lundi de 13:00 à 15:00. La pause déjeuner du groupe A dépend donc de
 * l'heure à laquelle se termine son TD.
 */
const target = {
  id: 1,
  weekId: 10,
  slotId: null,
  teachingId: 5,
  teaching: { id: 5, title: 'Test EDT', apogeeCode: 'R1.01', yearId: 3 },
  courseType: 'TD',
  promotionId: 1,
  groupId: 2,
  subgroupId: null,
  group: { id: 2, name: 'A' },
  subgroup: null,
  weekday: 'MONDAY',
  startTime: time('10:00'),
  durationMinutes: 60,
  isNeutralized: false,
  isEvaluation: false,
  isReplaced: false,
  rooms: [],
  teachers: [],
};

const promotionCourse = {
  id: 2,
  weekId: 10,
  promotionId: 1,
  groupId: null,
  subgroupId: null,
  subgroup: null,
  weekday: 'MONDAY',
  startTime: time('13:00'),
  durationMinutes: 120,
  rooms: [],
  teachers: [],
};

describe('TimetableService', () => {
  let prisma: {
    timetableEntry: {
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    teacherAvailability: { findMany: ReturnType<typeof vi.fn> };
    roomAvailability: { findMany: ReturnType<typeof vi.fn> };
  };
  let service: TimetableService;

  beforeEach(() => {
    prisma = {
      timetableEntry: {
        findUniqueOrThrow: vi.fn().mockResolvedValue(target),
        findUnique: vi.fn().mockResolvedValue(target),
        findMany: vi.fn().mockResolvedValue([promotionCourse]),
        update: vi.fn().mockResolvedValue({ ...target, durationMinutes: 90 }),
      },
      teacherAvailability: { findMany: vi.fn().mockResolvedValue([]) },
      roomAvailability: { findMany: vi.fn().mockResolvedValue([]) },
    };
    service = new TimetableService(prisma as unknown as PrismaService);
  });

  describe('placementOptions', () => {
    it('propose une grille par demi-heure, dans les horaires de l’établissement', async () => {
      const options = await service.placementOptions(10, 1);

      expect(options.duration).toBe(60);
      // Lundi 10:00 : le TD finit à 11:00, la pause de 11:00 à 13:00 est respectée
      expect(options.availability[0]?.['10:00']).toBe(true);
      // Lundi 12:30 : le TD chevaucherait le CM de 13:00
      expect(options.availability[0]?.['12:30']).toBe(false);
      // Samedi : 11:00 tient avant la fermeture de 12:00, 11:30 la dépasse (fin à 12:30),
      // et la grille s'arrête au dernier début possible, 11:30
      expect(options.availability[5]?.['11:00']).toBe(true);
      expect(options.availability[5]?.['11:30']).toBe(false);
      expect(options.availability[5]?.['12:00']).toBeUndefined();
    });
  });

  describe('update', () => {
    it('refuse une nouvelle durée qui supprime la pause déjeuner, en donnant la raison', async () => {
      // Avec 2 h 30, le TD finit à 12:30 : il ne reste que 30 min avant le CM de 13:00
      await expect(service.update(1, { durationMinutes: 150 })).rejects.toThrow(
        'Créneau refusé : les étudiants n’auraient plus 1 h de pause entre 12 h et 14 h.',
      );
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('accepte une nouvelle durée qui laisse au moins 1 h de pause', async () => {
      const updated = await service.update(1, { durationMinutes: 90 });

      expect(updated.durationMinutes).toBe(90);
      expect(prisma.timetableEntry.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { durationMinutes: 90 } }),
      );
    });

    it('nomme l’enseignant qui a déjà un cours sur le créneau', async () => {
      prisma.timetableEntry.findUnique.mockResolvedValue({
        ...target,
        teachers: [{ teacher: { id: 7, user: { acronym: 'JDU' } } }],
      });
      // Cours d'une autre promotion, avec le même enseignant, lundi de 10:00 à 11:00
      prisma.timetableEntry.findMany.mockResolvedValue([
        {
          ...promotionCourse,
          id: 3,
          promotionId: 9,
          startTime: time('10:00'),
          durationMinutes: 60,
          teachers: [{ teacherId: 7 }],
        },
      ]);

      await expect(service.update(1, { durationMinutes: 60 })).rejects.toThrow(
        'Créneau refusé : l’enseignant JDU a déjà un cours sur ce créneau.',
      );
    });

    it('refuse une heure de début hors de la grille', async () => {
      await expect(service.update(1, { weekday: 'MONDAY', startTime: '10:15' })).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('refuse une durée qui n’est pas un multiple de 30 avant de calculer le placement', async () => {
      await expect(service.update(1, { durationMinutes: 45 })).rejects.toThrow(BadRequestException);
      expect(prisma.timetableEntry.findUnique).not.toHaveBeenCalled();
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });
  });
});
