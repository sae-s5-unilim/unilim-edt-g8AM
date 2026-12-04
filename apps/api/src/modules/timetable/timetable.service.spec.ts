import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { CreateTimetableEntry } from '@unilim-edt/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service';
import { PlacementContextService } from './placement-context.service';
import { TimetableAudienceService } from './timetable-audience.service';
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
  isExtraTimeIncluded: false,
  extraTimeMinutes: null,
  isReplaced: false,
  rooms: [],
  teachers: [],
};

const promotionCourse = {
  id: 2,
  weekId: 10,
  teaching: { title: 'R1.06 Mathématiques discrètes' },
  courseType: 'CM',
  promotionId: 1,
  promotion: { name: 'BUT1' },
  groupId: null,
  subgroupId: null,
  subgroup: null,
  weekday: 'MONDAY',
  startTime: time('13:00'),
  durationMinutes: 120,
  rooms: [],
  teachers: [],
};

/** Corps d'un ajout à la main : un TD du groupe A, en attente, sauf indication contraire. */
const newEntry = (overrides: Partial<CreateTimetableEntry> = {}): CreateTimetableEntry => ({
  promotionId: 1,
  groupId: 2,
  subgroupId: null,
  teachingId: 5,
  courseType: 'TD',
  durationMinutes: 60,
  isNeutralized: false,
  isEvaluation: false,
  isExtraTimeIncluded: true,
  extraTimeMinutes: null,
  isAutonomous: false,
  isLocked: false,
  isReplaced: false,
  roomIds: [],
  teacherIds: [],
  weekday: null,
  startTime: null,
  ...overrides,
});

/** Refus nommant le cours qui gêne : par défaut, le CM de la promotion (lundi 13:00-15:00). */
const busy = (who = 'La promotion BUT1', from = '13:00', to = '15:00', type = 'CM'): string =>
  `${who} a déjà R1.06 Mathématiques discrètes (${type}) de ${from} à ${to}.`;

/** Même cours, dans une autre promotion (BUT2), qui gêne un enseignant ou une salle. */
const OTHER_PROMOTION_COURSE = 'R1.06 Mathématiques discrètes (CM, BUT2) de 10:00 à 11:00';

/** Raisons renvoyées dans `details` quand le placement est refusé. */
async function rejectionReasons(promise: Promise<unknown>): Promise<string[]> {
  const error: unknown = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(BadRequestException);
  const response = (error as BadRequestException).getResponse() as {
    message: string;
    details: Array<{ message: string }>;
  };
  expect(response.message).toBe('Créneau refusé');
  return response.details.map((detail) => detail.message);
}

/** Julie Durand (7) enseigne le cours et est indisponible (plage stricte) le mardi de 08:00 à 10:00. */
function withUnavailableTeacher(prisma: {
  timetableEntry: { findUnique: ReturnType<typeof vi.fn> };
  teacherAvailability: { findMany: ReturnType<typeof vi.fn> };
}): void {
  prisma.timetableEntry.findUnique.mockResolvedValue({
    ...target,
    teachers: [{ teacher: { id: 7, user: { firstName: 'Julie', lastName: 'Durand' } } }],
  });
  prisma.teacherAvailability.findMany.mockResolvedValue([
    {
      teacherId: 7,
      weekday: 'TUESDAY',
      kind: 'UNAVAILABLE',
      nature: 'STRICT',
      startTime: time('08:00'),
      endTime: time('10:00'),
    },
  ]);
}

describe('TimetableService', () => {
  let prisma: {
    timetableEntry: {
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
    };
    week: {
      findUniqueOrThrow: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
    };
    holiday: { findMany: ReturnType<typeof vi.fn> };
    year: { findUniqueOrThrow: ReturnType<typeof vi.fn> };
    teaching: { findUniqueOrThrow: ReturnType<typeof vi.fn> };
    teacher: { findMany: ReturnType<typeof vi.fn> };
    room: { findMany: ReturnType<typeof vi.fn> };
    group: { findUnique: ReturnType<typeof vi.fn> };
    subgroup: { findUnique: ReturnType<typeof vi.fn> };
    teacherAvailability: { findMany: ReturnType<typeof vi.fn> };
    roomAvailability: { findMany: ReturnType<typeof vi.fn> };
    $transaction: ReturnType<typeof vi.fn>;
    $executeRaw: ReturnType<typeof vi.fn>;
  };
  let service: TimetableService;

  beforeEach(() => {
    prisma = {
      timetableEntry: {
        findUniqueOrThrow: vi.fn().mockResolvedValue(target),
        findUnique: vi.fn().mockResolvedValue(target),
        findMany: vi.fn().mockResolvedValue([promotionCourse]),
        update: vi.fn().mockResolvedValue({ ...target, durationMinutes: 90 }),
        create: vi.fn().mockResolvedValue({
          ...target,
          id: 99,
          weekday: null,
          startTime: null,
          isLocked: false,
        }),
      },
      week: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 10 }),
        findUnique: vi.fn().mockResolvedValue({ id: 10, startDate: null, endDate: null }),
      },
      holiday: { findMany: vi.fn().mockResolvedValue([]) },
      // Pause déjeuner de l'année : 1 h libre entre 12:00 et 14:00 (#232)
      year: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          lunchStartTime: time('12:00'),
          lunchEndTime: time('14:00'),
          lunchMinutes: 60,
        }),
      },
      teaching: { findUniqueOrThrow: vi.fn().mockResolvedValue({ yearId: 3 }) },
      teacher: { findMany: vi.fn().mockResolvedValue([]) },
      room: { findMany: vi.fn().mockResolvedValue([]) },
      // Le groupe A (2) et son sous-groupe (6) appartiennent à la promotion 1
      group: { findUnique: vi.fn().mockResolvedValue({ promotionId: 1 }) },
      subgroup: {
        findUnique: vi.fn().mockResolvedValue({ groupId: 2, group: { promotionId: 1 } }),
      },
      teacherAvailability: { findMany: vi.fn().mockResolvedValue([]) },
      roomAvailability: { findMany: vi.fn().mockResolvedValue([]) },
      // La transaction simulée exécute son contenu sur ce même faux client
      $transaction: vi.fn((run: (tx: unknown) => unknown) => run(prisma)),
      $executeRaw: vi.fn().mockResolvedValue(0),
    };
    const db = prisma as unknown as PrismaService;
    service = new TimetableService(
      db,
      new PlacementContextService(db),
      new TimetableAudienceService(db),
    );
  });

  describe('placementOptions', () => {
    it('propose une grille par demi-heure, dans les horaires de l’établissement', async () => {
      const options = await service.placementOptions(10, 1);

      expect(options.duration).toBe(60);
      // Lundi 10:00 : le TD finit à 11:00, la pause de 12:00 à 13:00 est respectée
      expect(options.availability[0]?.['10:00']).toBe(true);
      // Lundi 12:30 : le TD ne laisserait que 30 min libres avant le CM de 13:00
      expect(options.availability[0]?.['12:30']).toBe(false);
      // Samedi, sans pause : 12:00 tient avant la fermeture de 13:00, 12:30 la dépasse, et la
      // grille s'arrête au dernier début possible, 12:30
      expect(options.availability[5]?.['12:00']).toBe(true);
      expect(options.availability[5]?.['12:30']).toBe(false);
      expect(options.availability[5]?.['13:00']).toBeUndefined();
    });

    it('explique chaque créneau refusé, une phrase par règle enfreinte, et seulement eux', async () => {
      const options = await service.placementOptions(10, 1);

      expect(options.reasons[0]?.['12:30']).toEqual([
        'Les étudiants n’auraient plus 1 h de pause déjeuner entre 12:00 et 14:00.',
        busy(),
      ]);
      expect(options.reasons[0]?.['14:00']).toEqual([busy()]);
      expect(options.reasons[5]?.['12:30']).toEqual([
        'Le cours finirait après la fermeture de l’établissement le samedi (13:00).',
      ]);
      expect(options.reasons[0]?.['10:00']).toBeUndefined();
    });

    it('ne bloque que les indisponibilités strictes d’un enseignant', async () => {
      prisma.timetableEntry.findUnique.mockResolvedValue({
        ...target,
        teachers: [{ teacher: { id: 7, user: { firstName: 'Julie', lastName: 'Durand' } } }],
      });
      const rule = (nature: string, start: string, end: string) => ({
        teacherId: 7,
        weekday: 'TUESDAY',
        kind: 'UNAVAILABLE',
        nature,
        startTime: time(start),
        endTime: time(end),
      });
      prisma.teacherAvailability.findMany.mockResolvedValue([
        rule('STRICT', '08:00', '10:00'),
        rule('FLEXIBLE', '14:00', '16:00'),
      ]);

      const options = await service.placementOptions(10, 1);

      expect(options.reasons[1]?.['08:00']).toEqual(['Julie Durand est indisponible à ce moment.']);
      // Une plage flexible est un souhait : le placement manuel reste possible
      expect(options.availability[1]?.['14:00']).toBe(true);
    });

    it('marque comme forçables les créneaux refusés seulement pour un enseignant indisponible', async () => {
      withUnavailableTeacher(prisma);

      const options = await service.placementOptions(10, 1);

      expect(options.forceable[1]?.['08:00']).toBe(true);
      // Lundi 12:30 : chevauchement avec le CM, rien à forcer
      expect(options.forceable[0]?.['12:30']).toBeUndefined();
      // Un créneau libre n'a rien à forcer non plus
      expect(options.forceable[0]?.['10:00']).toBeUndefined();
    });
  });

  describe('update', () => {
    it('refuse une nouvelle durée qui supprime la pause déjeuner, en donnant la raison', async () => {
      // Avec 2 h 30, le TD finit à 12:30 : il ne reste que 30 min avant le CM de 13:00
      expect(await rejectionReasons(service.update(1, { durationMinutes: 150 }))).toEqual([
        'Les étudiants n’auraient plus 1 h de pause déjeuner entre 12:00 et 14:00.',
      ]);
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
        teachers: [{ teacher: { id: 7, user: { firstName: 'Julie', lastName: 'Durand' } } }],
      });
      // Cours d'une autre promotion, avec le même enseignant, lundi de 10:00 à 11:00
      prisma.timetableEntry.findMany.mockResolvedValue([
        {
          ...promotionCourse,
          id: 3,
          promotionId: 9,
          promotion: { name: 'BUT2' },
          startTime: time('10:00'),
          durationMinutes: 60,
          teachers: [{ teacherId: 7 }],
        },
      ]);

      expect(await rejectionReasons(service.update(1, { durationMinutes: 60 }))).toEqual([
        `Julie Durand a déjà ${OTHER_PROMOTION_COURSE}.`,
      ]);
    });

    it('vérifie le nouvel enseignant envoyé, pas celui déjà enregistré', async () => {
      // L'enseignant 8 (Xavier Yvon) a déjà un cours lundi de 10:00 à 11:00, dans une autre promotion
      prisma.teacher.findMany.mockResolvedValue([
        { id: 8, user: { firstName: 'Xavier', lastName: 'Yvon' } },
      ]);
      prisma.timetableEntry.findMany.mockResolvedValue([
        {
          ...promotionCourse,
          id: 3,
          promotionId: 9,
          promotion: { name: 'BUT2' },
          startTime: time('10:00'),
          durationMinutes: 60,
          teachers: [{ teacherId: 8 }],
        },
      ]);

      expect(await rejectionReasons(service.update(1, { teacherIds: [8] }))).toEqual([
        `Xavier Yvon a déjà ${OTHER_PROMOTION_COURSE}.`,
      ]);
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('vérifie la nouvelle salle envoyée, pas celle déjà enregistrée', async () => {
      // La salle 4 (B101) est occupée lundi de 10:00 à 11:00 par une autre promotion
      prisma.room.findMany.mockResolvedValue([{ id: 4, name: 'B101' }]);
      prisma.timetableEntry.findMany.mockResolvedValue([
        {
          ...promotionCourse,
          id: 3,
          promotionId: 9,
          promotion: { name: 'BUT2' },
          startTime: time('10:00'),
          durationMinutes: 60,
          rooms: [{ roomId: 4 }],
        },
      ]);

      expect(await rejectionReasons(service.update(1, { roomIds: [4] }))).toEqual([
        `La salle B101 est déjà occupée par ${OTHER_PROMOTION_COURSE}.`,
      ]);
    });

    it('ne revérifie pas le placement quand la modification n’y touche pas (#304)', async () => {
      // isEvaluation y touche (étend le créneau occupé jusqu'au tiers temps) ;
      // isNeutralized, lui, ne change rien au placement.
      await service.update(1, { isNeutralized: true });

      expect(prisma.timetableEntry.findUnique).not.toHaveBeenCalled();
      expect(prisma.timetableEntry.update).toHaveBeenCalled();
    });

    it('accepte de remplacer un enseignant occupé par un enseignant libre', async () => {
      // Julie Durand (7) est enregistré sur le cours et a déjà cours à 10:00 ; on le remplace par Xavier Yvon (8)
      prisma.timetableEntry.findUnique.mockResolvedValue({
        ...target,
        teachers: [{ teacher: { id: 7, user: { firstName: 'Julie', lastName: 'Durand' } } }],
      });
      prisma.teacher.findMany.mockResolvedValue([
        { id: 8, user: { firstName: 'Xavier', lastName: 'Yvon' } },
      ]);
      prisma.timetableEntry.findMany.mockResolvedValue([
        {
          ...promotionCourse,
          id: 3,
          promotionId: 9,
          promotion: { name: 'BUT2' },
          startTime: time('10:00'),
          durationMinutes: 60,
          teachers: [{ teacherId: 7 }],
        },
      ]);

      await service.update(1, { teacherIds: [8] });
      expect(prisma.timetableEntry.update).toHaveBeenCalled();
    });

    it('renvoie 404 pour un enseignant inconnu', async () => {
      prisma.teacher.findMany.mockResolvedValue([]);
      await expect(service.update(1, { teacherIds: [999] })).rejects.toThrow(NotFoundException);
    });

    it('refuse une heure de début hors de la grille', async () => {
      await expect(service.update(1, { weekday: 'MONDAY', startTime: '10:15' })).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('demande confirmation (409) pour un enseignant indisponible, sans rien enregistrer', async () => {
      withUnavailableTeacher(prisma);

      const error: unknown = await service
        .update(1, { weekday: 'TUESDAY', startTime: '08:00' })
        .then(
          () => null,
          (caught: unknown) => caught,
        );

      expect(error).toBeInstanceOf(ConflictException);
      const response = (error as ConflictException).getResponse() as {
        details: Array<{ message: string }>;
      };
      expect(response.details.map((detail) => detail.message)).toEqual([
        'Julie Durand est indisponible à ce moment.',
      ]);
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('place malgré un enseignant indisponible quand le placement est confirmé', async () => {
      withUnavailableTeacher(prisma);

      await service.update(1, { weekday: 'TUESDAY', startTime: '08:00', force: true });

      expect(prisma.timetableEntry.update).toHaveBeenCalled();
    });

    it('refuse toujours une autre règle, même quand le placement est confirmé', async () => {
      // Lundi 12:30 : le TD chevaucherait le CM de la promotion
      expect(
        await rejectionReasons(
          service.update(1, { weekday: 'MONDAY', startTime: '12:30', force: true }),
        ),
      ).toContain(busy());
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('refuse une durée qui n’est pas un multiple de 30 avant de calculer le placement', async () => {
      await expect(service.update(1, { durationMinutes: 45 })).rejects.toThrow(BadRequestException);
      expect(prisma.timetableEntry.findUnique).not.toHaveBeenCalled();
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });
  });

  describe('update : tiers temps', () => {
    it('refuse de cocher « Évaluation » si la place manque pour le tiers temps', async () => {
      // Le cours (10:00-11:00) sans tiers temps ne gêne pas un cours à 11:00. Avec le tiers temps
      // (1 h -> 1 h 20, réservé jusqu'à 11:30), il le gêne.
      prisma.timetableEntry.findMany.mockResolvedValue([
        { ...promotionCourse, id: 5, startTime: time('11:00'), durationMinutes: 60 },
      ]);

      expect(await rejectionReasons(service.update(1, { isEvaluation: true }))).toEqual([
        busy('La promotion BUT1', '11:00', '12:00'),
      ]);
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('accepte de cocher « Évaluation » quand le tiers temps a la place', async () => {
      prisma.timetableEntry.findMany.mockResolvedValue([
        { ...promotionCourse, id: 5, startTime: time('11:30'), durationMinutes: 60 },
      ]);

      await service.update(1, { isEvaluation: true });
      expect(prisma.timetableEntry.update).toHaveBeenCalled();
    });

    it('une évaluation déjà posée occupe son créneau jusqu’à la fin du tiers temps, pas seulement sa durée normale', async () => {
      // Évaluation de 2 h (08:00-10:00) : tiers temps exact 2 h 40, réservé jusqu'à 11:00.
      prisma.timetableEntry.findMany.mockResolvedValue([
        { ...promotionCourse, isEvaluation: true, startTime: time('08:00'), durationMinutes: 120 },
      ]);

      // Pile à la fin de la durée normale (10:00) : refusé, le tiers temps continue jusqu'à 11:00.
      expect(await rejectionReasons(service.update(1, { startTime: '10:00' }))).toEqual([
        'La promotion BUT1 a déjà R1.06 Mathématiques discrètes (CM) de 08:00 à 10:00, ' +
          'réservé jusqu’à 11:00 pour le tiers temps.',
      ]);
    });

    it('un tiers temps compris dans la durée n’étend pas le créneau', async () => {
      // Même cas que le refus plus haut, mais le tiers temps tient dans l'heure du cours.
      prisma.timetableEntry.findMany.mockResolvedValue([
        { ...promotionCourse, id: 5, startTime: time('11:00'), durationMinutes: 60 },
      ]);

      await service.update(1, { isEvaluation: true, isExtraTimeIncluded: true });
      const [{ data }] = prisma.timetableEntry.update.mock.calls[0] as [
        { data: Record<string, unknown> },
      ];
      expect(data).toMatchObject({ isEvaluation: true, isExtraTimeIncluded: true });
    });

    it('une évaluation posée au tiers temps compris n’occupe que sa durée', async () => {
      prisma.timetableEntry.findMany.mockResolvedValue([
        {
          ...promotionCourse,
          isEvaluation: true,
          isExtraTimeIncluded: true,
          extraTimeMinutes: null,
          startTime: time('08:00'),
          durationMinutes: 120,
        },
      ]);

      await service.update(1, { startTime: '10:00' });
      expect(prisma.timetableEntry.update).toHaveBeenCalled();
    });

    it('réserve le tiers temps saisi à la main, arrondi à la demi-heure', async () => {
      // 1 h + 50 min saisies = 1 h 50, réservé jusqu'à 12:00 : le cours de 11:30 gêne.
      prisma.timetableEntry.findMany.mockResolvedValue([
        { ...promotionCourse, id: 5, startTime: time('11:30'), durationMinutes: 60 },
      ]);

      expect(
        await rejectionReasons(
          service.update(1, {
            isEvaluation: true,
            isExtraTimeIncluded: false,
            extraTimeMinutes: 50,
          }),
        ),
      ).toEqual([busy('La promotion BUT1', '11:30', '12:30')]);
    });

    it('refuse un tiers temps compris aussi long que l’évaluation', async () => {
      await expect(
        service.update(1, { isEvaluation: true, isExtraTimeIncluded: true, extraTimeMinutes: 60 }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('revérifie la saisie quand seule la durée change', async () => {
      prisma.timetableEntry.findUniqueOrThrow.mockResolvedValue({
        ...target,
        isEvaluation: true,
        isExtraTimeIncluded: true,
        extraTimeMinutes: 45,
      });

      await expect(service.update(1, { durationMinutes: 30 })).rejects.toThrow(BadRequestException);
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });
  });

  describe('update : public du cours', () => {
    it('place le cours dans un autre groupe de la même promotion', async () => {
      await service.update(1, { groupId: 3, subgroupId: null });

      expect(prisma.timetableEntry.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { group: { connect: { id: 3 } }, subgroup: { disconnect: true } },
        }),
      );
    });

    it('place un TP dans un sous-groupe de la même promotion', async () => {
      prisma.timetableEntry.findUniqueOrThrow.mockResolvedValue({ ...target, courseType: 'TP' });
      prisma.subgroup.findUnique.mockResolvedValue({ groupId: 2, group: { promotionId: 1 } });

      await service.update(1, { groupId: null, subgroupId: 5 });

      expect(prisma.timetableEntry.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { group: { disconnect: true }, subgroup: { connect: { id: 5 } } },
        }),
      );
    });

    it('repasse un CM à la promotion entière', async () => {
      prisma.timetableEntry.findUniqueOrThrow.mockResolvedValue({ ...target, courseType: 'CM' });

      await service.update(1, { groupId: null, subgroupId: null });

      expect(prisma.group.findUnique).not.toHaveBeenCalled();
      expect(prisma.timetableEntry.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { group: { disconnect: true }, subgroup: { disconnect: true } },
        }),
      );
    });

    it('refuse de placer un TD sur la promotion entière ou sur un sous-groupe', async () => {
      await expect(service.update(1, { groupId: null, subgroupId: null })).rejects.toThrow(
        'On ne peut pas attribuer un cours TD à une promotion ou à un sous-groupe.',
      );
      await expect(service.update(1, { groupId: null, subgroupId: 5 })).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('refuse de placer un TP sur la promotion entière ou sur un groupe', async () => {
      prisma.timetableEntry.findUniqueOrThrow.mockResolvedValue({ ...target, courseType: 'TP' });

      await expect(service.update(1, { groupId: 3, subgroupId: null })).rejects.toThrow(
        'On ne peut pas attribuer un cours TP à une promotion ou à un groupe.',
      );
      await expect(service.update(1, { groupId: null, subgroupId: null })).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('refuse de placer un CM sur un groupe', async () => {
      prisma.timetableEntry.findUniqueOrThrow.mockResolvedValue({ ...target, courseType: 'CM' });

      await expect(service.update(1, { groupId: 3, subgroupId: null })).rejects.toThrow(
        'On ne peut pas attribuer un cours CM à un groupe ou à un sous-groupe.',
      );
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('place une SAE sur n’importe quel public de sa promotion', async () => {
      prisma.timetableEntry.findUniqueOrThrow.mockResolvedValue({ ...target, courseType: 'SAE' });
      prisma.subgroup.findUnique.mockResolvedValue({ groupId: 2, group: { promotionId: 1 } });

      await service.update(1, { groupId: null, subgroupId: null });
      await service.update(1, { groupId: 3, subgroupId: null });
      await service.update(1, { groupId: null, subgroupId: 5 });

      expect(prisma.timetableEntry.update).toHaveBeenCalledTimes(3);
    });

    it('refuse un groupe d’une autre promotion, sans rien enregistrer', async () => {
      prisma.group.findUnique.mockResolvedValue({ promotionId: 2 });

      await expect(service.update(1, { groupId: 9, subgroupId: null })).rejects.toThrow(
        'Ce groupe n’appartient pas à la promotion du cours.',
      );
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('refuse un sous-groupe d’une autre promotion, sans rien enregistrer', async () => {
      prisma.subgroup.findUnique.mockResolvedValue({ groupId: 8, group: { promotionId: 2 } });

      await expect(service.update(1, { groupId: null, subgroupId: 9 })).rejects.toThrow(
        'Ce sous-groupe n’appartient pas à la promotion du cours.',
      );
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('renvoie 404 pour un groupe ou un sous-groupe inconnu', async () => {
      prisma.group.findUnique.mockResolvedValue(null);
      await expect(service.update(1, { groupId: 999, subgroupId: null })).rejects.toThrow(
        NotFoundException,
      );

      prisma.subgroup.findUnique.mockResolvedValue(null);
      await expect(service.update(1, { groupId: null, subgroupId: 999 })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('refuse un public qui a déjà cours à ce moment', async () => {
      // Le groupe 3 a un cours lundi de 10:00 à 11:00 : le groupe 2 (le cours actuel) n'est pas
      // gêné, mais le cours ne peut pas aller chez le groupe 3 à cette heure-là
      prisma.timetableEntry.findMany.mockResolvedValue([
        promotionCourse,
        {
          ...promotionCourse,
          id: 4,
          courseType: 'TD',
          groupId: 3,
          group: { name: 'B' },
          startTime: time('10:00'),
          durationMinutes: 60,
        },
      ]);

      expect(await rejectionReasons(service.update(1, { groupId: 3, subgroupId: null }))).toEqual([
        busy('B', '10:00', '11:00', 'TD'),
      ]);
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('ne gêne pas le groupe actuel : le cours y reste libre de toute collision d’un autre groupe', async () => {
      prisma.timetableEntry.findMany.mockResolvedValue([
        promotionCourse,
        { ...promotionCourse, id: 4, groupId: 3, startTime: time('10:00'), durationMinutes: 60 },
      ]);

      await service.update(1, { durationMinutes: 60 });
      expect(prisma.timetableEntry.update).toHaveBeenCalled();
    });

    it('ne touche pas au public quand la modification ne l’envoie pas', async () => {
      await service.update(1, { durationMinutes: 90 });

      expect(prisma.group.findUnique).not.toHaveBeenCalled();
      expect(prisma.timetableEntry.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { durationMinutes: 90 } }),
      );
    });
  });

  describe('create', () => {
    it('refuse une durée qui n’est pas un multiple de 30', async () => {
      await expect(service.create(10, newEntry({ durationMinutes: 45 }))).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.timetableEntry.create).not.toHaveBeenCalled();
    });

    it('refuse un CM attribué à un groupe ou à un sous-groupe', async () => {
      await expect(service.create(10, newEntry({ courseType: 'CM' }))).rejects.toThrow(
        BadRequestException,
      );
      await expect(
        service.create(10, newEntry({ courseType: 'CM', groupId: null, subgroupId: 6 })),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.timetableEntry.create).not.toHaveBeenCalled();
    });

    it('accepte un CM dont le groupe et le sous-groupe sont absents du corps', async () => {
      // Champs absents : ils valent undefined et non null
      await service.create(
        10,
        newEntry({ courseType: 'CM', groupId: undefined, subgroupId: undefined }),
      );
      expect(prisma.timetableEntry.create).toHaveBeenCalled();
    });

    it('refuse un TD attribué à toute la promotion ou à un sous-groupe', async () => {
      await expect(service.create(10, newEntry({ groupId: null }))).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.create(10, newEntry({ groupId: null, subgroupId: 6 }))).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.timetableEntry.create).not.toHaveBeenCalled();
    });

    it('refuse un TP attribué à toute la promotion ou à un groupe', async () => {
      await expect(
        service.create(10, newEntry({ courseType: 'TP', groupId: null })),
      ).rejects.toThrow(BadRequestException);
      await expect(service.create(10, newEntry({ courseType: 'TP' }))).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.timetableEntry.create).not.toHaveBeenCalled();
    });

    it('refuse un groupe ou un sous-groupe d’une autre promotion', async () => {
      prisma.group.findUnique.mockResolvedValue({ promotionId: 9 });
      await expect(service.create(10, newEntry())).rejects.toThrow(BadRequestException);

      prisma.subgroup.findUnique.mockResolvedValue({
        groupId: 2,
        group: { promotionId: 9 },
      });
      await expect(
        service.create(10, newEntry({ courseType: 'TP', groupId: null, subgroupId: 6 })),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.timetableEntry.create).not.toHaveBeenCalled();
    });

    it('ne vérifie pas le placement d’un cours créé en attente', async () => {
      await service.create(10, newEntry());
      expect(prisma.timetableEntry.findMany).not.toHaveBeenCalled();
      expect(prisma.timetableEntry.create).toHaveBeenCalled();
    });

    it('accepte un cours posé sur un créneau libre, sans écarter de cours de la semaine', async () => {
      await service.create(10, newEntry({ weekday: 'MONDAY', startTime: '10:00' }));
      // Le cours n'existe pas encore : aucun identifiant n'est exclu de la comparaison
      const [query] = prisma.timetableEntry.findMany.mock.calls[0] as [{ where: object }];
      expect(query.where).not.toHaveProperty('id');
      expect(prisma.timetableEntry.create).toHaveBeenCalled();
    });

    it('refuse un cours posé alors que les étudiants ont déjà cours, en donnant la raison', async () => {
      // Le CM de la promotion occupe le lundi de 13:00 à 15:00
      expect(
        await rejectionReasons(
          service.create(10, newEntry({ weekday: 'MONDAY', startTime: '14:00' })),
        ),
      ).toEqual([busy()]);
      expect(prisma.timetableEntry.create).not.toHaveBeenCalled();
    });

    it('rattache un sous-groupe à son groupe pour détecter les conflits', async () => {
      // TD du groupe A (2) lundi de 10:00 à 11:00 ; on ajoute un TP de son sous-groupe en même temps
      prisma.timetableEntry.findMany.mockResolvedValue([
        {
          ...promotionCourse,
          id: 3,
          courseType: 'TD',
          groupId: 2,
          group: { name: 'A' },
          startTime: time('10:00'),
          durationMinutes: 60,
        },
      ]);
      expect(
        await rejectionReasons(
          service.create(
            10,
            newEntry({
              courseType: 'TP',
              groupId: null,
              subgroupId: 6,
              weekday: 'MONDAY',
              startTime: '10:00',
            }),
          ),
        ),
      ).toEqual([busy('A', '10:00', '11:00', 'TD')]);
    });

    it('vérifie les enseignants envoyés', async () => {
      // L'enseignant 8 (Xavier Yvon) a déjà un cours lundi de 10:00 à 11:00, dans une autre promotion
      prisma.teacher.findMany.mockResolvedValue([
        { id: 8, user: { firstName: 'Xavier', lastName: 'Yvon' } },
      ]);
      prisma.timetableEntry.findMany.mockResolvedValue([
        {
          ...promotionCourse,
          id: 3,
          promotionId: 9,
          promotion: { name: 'BUT2' },
          startTime: time('10:00'),
          durationMinutes: 60,
          teachers: [{ teacherId: 8 }],
        },
      ]);
      expect(
        await rejectionReasons(
          service.create(10, newEntry({ weekday: 'MONDAY', startTime: '10:00', teacherIds: [8] })),
        ),
      ).toEqual([`Xavier Yvon a déjà ${OTHER_PROMOTION_COURSE}.`]);
    });

    it('refuse un enseignant indisponible sans demander confirmation, le corps n’ayant pas de force', async () => {
      prisma.teacher.findMany.mockResolvedValue([
        { id: 7, user: { firstName: 'Julie', lastName: 'Durand' } },
      ]);
      prisma.teacherAvailability.findMany.mockResolvedValue([
        {
          teacherId: 7,
          weekday: 'TUESDAY',
          kind: 'UNAVAILABLE',
          nature: 'STRICT',
          startTime: time('08:00'),
          endTime: time('10:00'),
        },
      ]);
      expect(
        await rejectionReasons(
          service.create(10, newEntry({ weekday: 'TUESDAY', startTime: '08:00', teacherIds: [7] })),
        ),
      ).toEqual(['Julie Durand est indisponible à ce moment.']);
      expect(prisma.timetableEntry.create).not.toHaveBeenCalled();
    });

    it('vérifie les salles envoyées', async () => {
      // La salle 4 (B101) est occupée lundi de 10:00 à 11:00 par une autre promotion
      prisma.room.findMany.mockResolvedValue([{ id: 4, name: 'B101' }]);
      prisma.timetableEntry.findMany.mockResolvedValue([
        {
          ...promotionCourse,
          id: 3,
          promotionId: 9,
          promotion: { name: 'BUT2' },
          startTime: time('10:00'),
          durationMinutes: 60,
          rooms: [{ roomId: 4 }],
        },
      ]);
      expect(
        await rejectionReasons(
          service.create(10, newEntry({ weekday: 'MONDAY', startTime: '10:00', roomIds: [4] })),
        ),
      ).toEqual([`La salle B101 est déjà occupée par ${OTHER_PROMOTION_COURSE}.`]);
    });

    it('refuse une heure de début hors de la grille', async () => {
      await expect(
        service.create(10, newEntry({ weekday: 'MONDAY', startTime: '10:15' })),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.timetableEntry.create).not.toHaveBeenCalled();
    });
  });

  describe('duplicate', () => {
    it('crée une copie en attente, non verrouillée, avec les mêmes salles et enseignants', async () => {
      // L'original est posé, verrouillé et rattaché à un créneau prévisionnel
      prisma.timetableEntry.findUniqueOrThrow.mockResolvedValue({
        ...target,
        slotId: 12,
        isLocked: true,
        isEvaluation: true,
        isExtraTimeIncluded: false,
        extraTimeMinutes: 50,
        rooms: [{ roomId: 4 }],
        teachers: [{ teacherId: 7 }],
      });

      const copy = await service.duplicate(1);

      expect(copy.id).toBe(99);
      const [{ data }] = prisma.timetableEntry.create.mock.calls[0] as [
        { data: Record<string, unknown> },
      ];
      expect(data).toMatchObject({
        weekId: 10,
        promotionId: 1,
        groupId: 2,
        teachingId: 5,
        courseType: 'TD',
        durationMinutes: 60,
        weekday: null,
        startTime: null,
        isEvaluation: true,
        isExtraTimeIncluded: false,
        extraTimeMinutes: 50,
        isLocked: false,
        rooms: { create: [{ roomId: 4 }] },
        teachers: { create: [{ teacherId: 7 }] },
      });
      // slot_id est unique : la copie n'est pas rattachée au prévisionnel de l'original
      expect(data).not.toHaveProperty('slotId');
    });

    it('reprend les enseignants du créneau quand l’original n’en a pas à lui', async () => {
      // Enseignants 7 et 8 sur le créneau, 8 aussi remplaçant : il ne doit être lié qu'une fois
      prisma.timetableEntry.findUniqueOrThrow.mockResolvedValue({
        ...target,
        slotId: 12,
        teachers: [],
        slot: { teachers: [{ teacherId: 7 }, { teacherId: 8 }], substituteTeacherId: 8 },
      });

      await service.duplicate(1);

      const [{ data }] = prisma.timetableEntry.create.mock.calls[0] as [
        { data: Record<string, unknown> },
      ];
      expect(data).toMatchObject({
        teachers: { create: [{ teacherId: 7 }, { teacherId: 8 }] },
      });
    });

    describe('jours fériés et vacances', () => {
      it('refuse strictement de poser un cours sur un jour férié actif', async () => {
        prisma.week.findUnique.mockResolvedValue({
          id: 10,
          startDate: new Date('2024-11-11T00:00:00.000Z'),
          endDate: new Date('2024-11-16T00:00:00.000Z'),
        });
        prisma.holiday.findMany.mockResolvedValue([
          {
            name: 'Armistice 1918',
            startDate: new Date('2024-11-11T00:00:00.000Z'),
            endDate: new Date('2024-11-11T00:00:00.000Z'),
            isActive: true,
          },
        ]);

        const reasons = await rejectionReasons(
          service.create(
            10,
            newEntry({ weekday: 'MONDAY', startTime: '09:00', durationMinutes: 60 }),
          ),
        );

        expect(reasons).toContain(
          'Le 2024-11-11 est un jour férié ou chômé (Armistice 1918). Aucun cours ne peut être placé ce jour-là.',
        );
      });
    });
  });

  describe('splitToTp', () => {
    /** Un TD en autonomie sans enseignant, posé dans la grille et rattaché au créneau 12. */
    const autonomousTd = (overrides: Record<string, unknown> = {}) => ({
      ...target,
      slotId: 12,
      isAutonomous: true,
      teachers: [],
      slot: { teachers: [], substituteTeacherId: null },
      postponedToId: null,
      postponedFrom: null,
      ...overrides,
    });

    /** Prépare le TD lu et les sous-groupes actifs de son groupe. */
    const prepare = (
      overrides: Record<string, unknown> = {},
      subgroups = [{ id: 21 }, { id: 22 }],
    ) => {
      prisma.timetableEntry.findUniqueOrThrow.mockResolvedValue(autonomousTd(overrides));
      const findMany = vi.fn().mockResolvedValue(subgroups);
      (prisma.subgroup as unknown as { findMany: typeof findMany }).findMany = findMany;
      // Chaque écriture rend la ligne écrite, comme Prisma
      prisma.timetableEntry.update = vi
        .fn()
        .mockImplementation(({ data }: { data: object }) =>
          Promise.resolve({ ...target, ...data, postponedTo: null, postponedFrom: null }),
        );
      prisma.timetableEntry.create = vi
        .fn()
        .mockImplementation(({ data }: { data: object }) =>
          Promise.resolve({ ...target, id: 101, ...data, postponedTo: null, postponedFrom: null }),
        );
      return { findMany };
    };

    it('casse le TD en un TP par sous-groupe actif, reliés au créneau du TD', async () => {
      const { findMany } = prepare();

      const result = await service.splitToTp(1);

      expect(result).toHaveLength(2);
      // Les sous-groupes archivés sont écartés
      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { groupId: 2, archived: false } }),
      );
      // Le premier TP reprend le cours d'origine (créneau, place, salles)
      expect(prisma.timetableEntry.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: {
            courseType: 'TP',
            groupId: null,
            subgroupId: 21,
            isAutonomous: true,
            splitFromSlotId: 12,
          },
        }),
      );
      // Le suivant attend dans la zone d'attente, sans créneau à lui
      expect(prisma.timetableEntry.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            weekId: 10,
            courseType: 'TP',
            groupId: null,
            subgroupId: 22,
            weekday: null,
            startTime: null,
            isAutonomous: true,
            isLocked: false,
            splitFromSlotId: 12,
          }) as unknown,
        }),
      );
    });

    it('écrit sous le verrou de la semaine', async () => {
      prepare();

      await service.splitToTp(1);

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });

    it('refuse une semaine réalisée (409) sans rien écrire', async () => {
      prepare();
      prisma.week.findUniqueOrThrow.mockResolvedValue({ id: 10, isCompleted: true });

      await expect(service.splitToTp(1)).rejects.toThrow(ConflictException);
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('refuse un cours reporté ou une copie reportée (409)', async () => {
      prepare({ postponedToId: 50 });
      await expect(service.splitToTp(1)).rejects.toThrow(ConflictException);

      prepare({ postponedFrom: { id: 49 } });
      await expect(service.splitToTp(1)).rejects.toThrow(ConflictException);
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });

    it('refuse un TD non autonome', async () => {
      prepare({ isAutonomous: false });

      await expect(service.splitToTp(1)).rejects.toThrow(BadRequestException);
    });

    it('refuse un TD avec un enseignant, à lui ou à son créneau', async () => {
      prepare({ teachers: [{ teacherId: 7 }] });
      await expect(service.splitToTp(1)).rejects.toThrow(BadRequestException);

      prepare({ slot: { teachers: [], substituteTeacherId: 8 } });
      await expect(service.splitToTp(1)).rejects.toThrow(BadRequestException);
    });

    it('refuse une évaluation', async () => {
      prepare({ isEvaluation: true });

      await expect(service.splitToTp(1)).rejects.toThrow(BadRequestException);
    });

    it('refuse un groupe qui a moins de deux sous-groupes actifs', async () => {
      prepare({}, [{ id: 21 }]);

      await expect(service.splitToTp(1)).rejects.toThrow(BadRequestException);
      expect(prisma.timetableEntry.update).not.toHaveBeenCalled();
    });
  });
});

describe('TimetableService.weekEntryCounts', () => {
  const setup = (promotionYearId: number | null) => {
    const groupBy = vi
      .fn()
      .mockResolvedValueOnce([{ weekId: 12, _count: { _all: 3 } }])
      .mockResolvedValueOnce([{ weekId: 11, _count: { _all: 2 } }]);
    const prisma = {
      week: { findMany: vi.fn().mockResolvedValue([{ id: 11 }, { id: 12 }, { id: 13 }]) },
      promotion: {
        findUnique: vi
          .fn()
          .mockResolvedValue(promotionYearId === null ? null : { yearId: promotionYearId }),
      },
      year: { findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 3 }) },
      timetableEntry: { groupBy },
    };
    const db = prisma as unknown as PrismaService;
    const service = new TimetableService(
      db,
      new PlacementContextService(db),
      new TimetableAudienceService(db),
    );
    return { groupBy, service };
  };

  it('donne une ligne par semaine, à zéro quand la semaine n’a aucun cours', async () => {
    const { service } = setup(3);
    await expect(service.weekEntryCounts(3, 1)).resolves.toEqual([
      { weekId: 11, placed: 0, waiting: 2 },
      { weekId: 12, placed: 3, waiting: 0 },
      { weekId: 13, placed: 0, waiting: 0 },
    ]);
  });

  it('ne compte pas en attente une référence reportée', async () => {
    const { groupBy, service } = setup(3);
    await service.weekEntryCounts(3, 1);
    expect(groupBy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ weekday: null, postponedToId: null }) as unknown,
      }),
    );
  });

  it('refuse une promotion inconnue ou d’une autre année', async () => {
    await expect(setup(null).service.weekEntryCounts(3, 1)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(setup(4).service.weekEntryCounts(3, 1)).rejects.toBeInstanceOf(NotFoundException);
  });
});
