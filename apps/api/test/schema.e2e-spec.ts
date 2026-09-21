import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import type { Prisma } from '../src/generated/prisma/client';

/**
 * Vérifie que la base elle-même refuse les données incohérentes, quel que soit le code qui
 * tente de les écrire. Chaque test travaille dans une transaction annulée à la fin : la base
 * n'est jamais modifiée.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});

/** « 08:30 » -> valeur d'une colonne `time` (Prisma utilise le 1er janvier 1970 en UTC). */
const at = (value: string): Date => new Date(`1970-01-01T${value}:00.000Z`);

class Rollback extends Error {}

/** Exécute `work` dans une transaction toujours annulée, et renvoie son résultat. */
async function inRollback<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  let result: T | undefined;
  await prisma
    .$transaction(async (tx) => {
      result = await work(tx);
      throw new Rollback();
    })
    .catch((error: unknown) => {
      if (!(error instanceof Rollback)) throw error;
    });
  return result as T;
}

/** Une année minimale : une semaine, une promotion BUT1 avec un groupe G1 et un sous-groupe G1A. */
async function createYear(tx: Prisma.TransactionClient) {
  const year = await tx.year.create({
    data: {
      name: 'test',
      periodicity: 'SEMESTER',
      weeks: { create: { number: 1, name: 'S1' } },
      promotions: {
        create: {
          name: 'BUT1',
          groups: { create: { name: 'G1', subgroups: { create: { name: 'G1A' } } } },
        },
      },
      teachings: {
        create: {
          apogeeCode: 'TEST01',
          title: 'Enseignement de test',
          cmHoursInitial: 10,
          tdHoursInitial: 10,
          tpHoursInitial: 10,
        },
      },
    },
    include: {
      weeks: true,
      teachings: true,
      promotions: { include: { groups: { include: { subgroups: true } } } },
    },
  });
  const promotion = year.promotions[0]!;
  const group = promotion.groups[0]!;
  return {
    year,
    week: year.weeks[0]!,
    teaching: year.teachings[0]!,
    promotion,
    group,
    subgroup: group.subgroups[0]!,
  };
}

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Schéma de la base (contraintes)', () => {
  it('accepte un créneau prévisionnel qui vise un seul public', async () => {
    const slot = await inRollback(async (tx) => {
      const { week, teaching, group } = await createYear(tx);
      return tx.slot.create({
        data: {
          weekId: week.id,
          teachingId: teaching.id,
          courseType: 'TD',
          durationMinutes: 120,
          groupId: group.id,
        },
      });
    });
    expect(slot.durationMinutes).toBe(120);
  });

  it('refuse un créneau qui vise à la fois une promotion et un groupe', async () => {
    await expect(
      inRollback(async (tx) => {
        const { week, teaching, promotion, group } = await createYear(tx);
        await tx.slot.create({
          data: {
            weekId: week.id,
            teachingId: teaching.id,
            courseType: 'TD',
            durationMinutes: 120,
            promotionId: promotion.id,
            groupId: group.id,
          },
        });
      }),
    ).rejects.toThrow(/slots_single_audience/);
  });

  it('refuse un créneau sans public', async () => {
    await expect(
      inRollback(async (tx) => {
        const { week, teaching } = await createYear(tx);
        await tx.slot.create({
          data: { weekId: week.id, teachingId: teaching.id, courseType: 'CM', durationMinutes: 90 },
        });
      }),
    ).rejects.toThrow(/slots_single_audience/);
  });

  it('refuse deux groupes du même nom dans une promotion', async () => {
    await expect(
      inRollback(async (tx) => {
        const { promotion } = await createYear(tx);
        await tx.group.create({ data: { promotionId: promotion.id, name: 'G1' } });
      }),
    ).rejects.toThrow(/Unique constraint/);
  });

  it('refuse deux salles du même nom', async () => {
    await expect(
      inRollback(async (tx) => {
        const room = { seatCapacity: 30, computerCapacity: 0, examCapacity: 30 };
        await tx.room.create({ data: { name: 'Z999', ...room } });
        await tx.room.create({ data: { name: 'Z999', ...room } });
      }),
    ).rejects.toThrow(/Unique constraint/);
  });

  it('refuse une plage dont la fin précède le début', async () => {
    await expect(
      inRollback(async (tx) => {
        const { year } = await createYear(tx);
        const room = await tx.room.create({
          data: { name: 'Z998', seatCapacity: 10, computerCapacity: 0, examCapacity: 10 },
        });
        await tx.roomAvailability.create({
          data: {
            roomId: room.id,
            yearId: year.id,
            weekday: 'MONDAY',
            startTime: at('14:00'),
            endTime: at('08:00'),
          },
        });
      }),
    ).rejects.toThrow(/room_availabilities_valid_range/);
  });

  it('refuse un cours placé avec un jour mais sans heure', async () => {
    await expect(
      inRollback(async (tx) => {
        const { week, teaching, promotion } = await createYear(tx);
        await tx.timetableEntry.create({
          data: {
            weekId: week.id,
            teachingId: teaching.id,
            courseType: 'CM',
            promotionId: promotion.id,
            weekday: 'MONDAY',
            durationMinutes: 90,
          },
        });
      }),
    ).rejects.toThrow(/timetable_entries_placed_consistently/);
  });

  it('refuse de supprimer un groupe utilisé par le calendrier prévisionnel (#46)', async () => {
    await expect(
      inRollback(async (tx) => {
        const { week, teaching, group } = await createYear(tx);
        await tx.slot.create({
          data: {
            weekId: week.id,
            teachingId: teaching.id,
            courseType: 'TD',
            durationMinutes: 120,
            groupId: group.id,
          },
        });
        await tx.group.delete({ where: { id: group.id } });
      }),
    ).rejects.toThrow(/Foreign key constraint|foreign key/i);
  });

  it('supprime l’emploi du temps d’un cours avec son créneau prévisionnel (#2)', async () => {
    const remaining = await inRollback(async (tx) => {
      const { week, teaching, promotion } = await createYear(tx);
      const slot = await tx.slot.create({
        data: {
          weekId: week.id,
          teachingId: teaching.id,
          courseType: 'CM',
          durationMinutes: 90,
          promotionId: promotion.id,
        },
      });
      await tx.timetableEntry.create({
        data: {
          slotId: slot.id,
          weekId: week.id,
          teachingId: teaching.id,
          courseType: 'CM',
          promotionId: promotion.id,
          weekday: 'TUESDAY',
          startTime: at('08:00'),
          durationMinutes: 90,
        },
      });
      await tx.slot.delete({ where: { id: slot.id } });
      return tx.timetableEntry.count({ where: { weekId: week.id } });
    });
    expect(remaining).toBe(0);
  });

  it('accepte le même cours pour deux groupes, même enseignant, même salle, au même moment', async () => {
    const placed = await inRollback(async (tx) => {
      const { year, week, teaching, promotion, group } = await createYear(tx);
      const otherGroup = await tx.group.create({ data: { promotionId: promotion.id, name: 'G2' } });
      const user = await tx.user.create({
        data: {
          username: 'test.jl',
          email: 'test.jl@example.com',
          firstName: 'Test',
          lastName: 'JL',
          acronym: 'ZZ',
          role: 'VIEWER',
        },
      });
      const teacher = await tx.teacher.create({ data: { userId: user.id, yearId: year.id } });
      const room = await tx.room.create({
        data: { name: 'Z997', seatCapacity: 40, computerCapacity: 0, examCapacity: 40 },
      });
      for (const g of [group, otherGroup]) {
        await tx.timetableEntry.create({
          data: {
            weekId: week.id,
            teachingId: teaching.id,
            courseType: 'TD',
            promotionId: promotion.id,
            groupId: g.id,
            weekday: 'WEDNESDAY',
            startTime: at('10:00'),
            durationMinutes: 120,
            rooms: { create: { roomId: room.id } },
            teachers: { create: { teacherId: teacher.id } },
          },
        });
      }
      return tx.timetableEntry.count({ where: { weekId: week.id, weekday: 'WEDNESDAY' } });
    });
    expect(placed).toBe(2);
  });

  it('enregistre une disponibilité saisie comme telle (évolution #40)', async () => {
    const rule = await inRollback(async (tx) => {
      const { year } = await createYear(tx);
      const room = await tx.room.create({
        data: { name: 'Z996', seatCapacity: 10, computerCapacity: 0, examCapacity: 10 },
      });
      return tx.roomAvailability.create({
        data: {
          roomId: room.id,
          yearId: year.id,
          kind: 'AVAILABLE',
          weekday: 'TUESDAY',
          startTime: at('17:30'),
          endTime: at('19:30'),
        },
      });
    });
    expect(rule.kind).toBe('AVAILABLE');
    expect(rule.startTime.toISOString().slice(11, 16)).toBe('17:30');
  });
});
