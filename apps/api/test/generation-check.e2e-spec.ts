import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { GenerationCheck } from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Vérification avant une génération (#428) : les créneaux des semaines passées sans cours placé
 * ni reporté, et le volume horaire de chaque groupe. Un cours reporté compte comme présent.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `chk-admin-${tag}`;

let asAdmin: INestApplication<App>;

/** Valent 0 tant que les données n'existent pas : le nettoyage ne vise alors aucune ligne. */
let yearId = 0;
const weekIds: number[] = [0, 0, 0];
let promotionId = 0;
let groupAId = 0;
let groupBId = 0;
let teachingId = 0;
const slotIds = { cm: 0, tdA: 0, tdB: 0 };

beforeAll(async () => {
  await prisma.user.create({
    data: {
      username: admin,
      email: `${admin}@example.com`,
      firstName: 'Test',
      lastName: tag,
      acronym: `K${tag.slice(0, 2)}`,
      role: 'ADMIN',
    },
  });

  const year = await prisma.year.create({
    data: {
      name: `Vérification ${tag}`,
      periodicity: 'SEMESTER',
      weeks: {
        create: [
          { name: 'S01', number: 1 },
          { name: 'S02', number: 2 },
          { name: 'S03', number: 3 },
        ],
      },
      promotions: { create: { name: `BUT1 ${tag}` } },
      teachings: {
        create: {
          title: 'Test vérification',
          apogeeCode: `V${tag.slice(0, 8)}`,
          cmHoursInitial: 10,
          tdHoursInitial: 10,
          tpHoursInitial: 10,
        },
      },
    },
    include: { weeks: { orderBy: { number: 'asc' } }, promotions: true, teachings: true },
  });
  yearId = year.id;
  year.weeks.forEach((week, index) => (weekIds[index] = week.id));
  promotionId = year.promotions[0]!.id;
  teachingId = year.teachings[0]!.id;
  groupAId = (await prisma.group.create({ data: { promotionId, name: 'A' } })).id;
  groupBId = (await prisma.group.create({ data: { promotionId, name: 'B' } })).id;

  // Semaine 1 : un CM de 2 h pour la promotion, un TD de 1 h 30 par groupe
  const slot = (courseType: 'CM' | 'TD', durationMinutes: number, audience: object) =>
    prisma.slot.create({
      data: { weekId: weekIds[0]!, teachingId, courseType, durationMinutes, ...audience },
    });
  slotIds.cm = (await slot('CM', 120, { promotionId })).id;
  slotIds.tdA = (await slot('TD', 90, { groupId: groupAId })).id;
  slotIds.tdB = (await slot('TD', 90, { groupId: groupBId })).id;

  // Le CM et le TD du groupe A sont placés ; le TD du groupe B n'a aucun cours
  const placed = (
    slotId: number,
    courseType: 'CM' | 'TD',
    durationMinutes: number,
    audience: object,
  ) =>
    prisma.timetableEntry.create({
      data: {
        weekId: weekIds[0]!,
        slotId,
        teachingId,
        courseType,
        promotionId,
        durationMinutes,
        weekday: 'MONDAY',
        startTime: new Date('1970-01-01T08:00:00Z'),
        ...audience,
      },
    });
  await placed(slotIds.cm, 'CM', 120, {});
  await placed(slotIds.tdA, 'TD', 90, { groupId: groupAId });

  asAdmin = await createTestApp(admin);
});

afterAll(async () => {
  await prisma.year.deleteMany({ where: { id: yearId } });
  await prisma.user.deleteMany({ where: { username: admin } });
  await asAdmin.close();
  await prisma.$disconnect();
});

const check = async (weekId: number, query = '') =>
  bodyOf<GenerationCheck>(
    await request(asAdmin.getHttpServer())
      .get(`/api/weeks/${weekId}/generation-check${query}`)
      .expect(200),
  );

const minutesOf = (result: GenerationCheck, name: string) =>
  result.promotions[0]!.groups.find((group) => group.name === name);

describe('Vérifier avant une génération', () => {
  it('ne regarde que les semaines précédentes : rien à signaler en semaine 1', async () => {
    const result = await check(weekIds[0]!);

    expect(result.missingSlots).toEqual([]);
    expect(result.hasIssues).toBe(false);
    expect(minutesOf(result, 'A')).toMatchObject({ expectedMinutes: 0, coveredMinutes: 0 });
  });

  it('signale un créneau passé sans cours, et l’écart de volume entre les groupes', async () => {
    const result = await check(weekIds[1]!);

    expect(result.missingSlots).toEqual([
      expect.objectContaining({
        slotId: slotIds.tdB,
        weekName: 'S01',
        courseType: 'TD',
        audience: 'B',
        durationMinutes: 90,
      }),
    ]);
    // Le CM de promotion compte pour chaque groupe : 2 h + 1 h 30 prévus pour tous les deux
    expect(minutesOf(result, 'A')).toMatchObject({ expectedMinutes: 210, coveredMinutes: 210 });
    expect(minutesOf(result, 'B')).toMatchObject({ expectedMinutes: 210, coveredMinutes: 120 });
    expect(result.promotions[0]!.isBalanced).toBe(false);
    expect(result.hasIssues).toBe(true);
  });

  it('compte un cours reporté comme présent, sans ajouter ses heures une seconde fois', async () => {
    // Le TD du groupe B est reporté en semaine 3 : une copie en attente, et l'original gelé
    const copy = await prisma.timetableEntry.create({
      data: {
        weekId: weekIds[2]!,
        teachingId,
        courseType: 'TD',
        promotionId,
        groupId: groupBId,
        durationMinutes: 90,
      },
    });
    await prisma.timetableEntry.create({
      data: {
        weekId: weekIds[0]!,
        slotId: slotIds.tdB,
        teachingId,
        courseType: 'TD',
        promotionId,
        groupId: groupBId,
        durationMinutes: 90,
        postponedToId: copy.id,
      },
    });

    // En semaine 2 comme en semaine 3 : plus rien de manquant, et les deux groupes à égalité
    for (const weekId of [weekIds[1]!, weekIds[2]!]) {
      const result = await check(weekId);
      expect(result.missingSlots).toEqual([]);
      expect(minutesOf(result, 'B')).toMatchObject({ expectedMinutes: 210, coveredMinutes: 210 });
      expect(result.promotions[0]!.isBalanced).toBe(true);
      expect(result.hasIssues).toBe(false);
    }
  });

  it('ignore un créneau neutralisé, qui n’a pas d’heures à placer', async () => {
    await prisma.slot.create({
      data: {
        weekId: weekIds[0]!,
        teachingId,
        courseType: 'TD',
        durationMinutes: 60,
        groupId: groupAId,
        isNeutralized: true,
      },
    });

    const result = await check(weekIds[1]!);

    expect(result.missingSlots).toEqual([]);
    expect(minutesOf(result, 'A')).toMatchObject({ expectedMinutes: 210 });
  });

  it('se limite aux promotions demandées', async () => {
    const other = await prisma.promotion.create({ data: { yearId, name: `BUT2 ${tag}` } });

    const only = await check(weekIds[1]!, `?promotionIds=${other.id}`);

    expect(only.promotions.map((promotion) => promotion.promotionId)).toEqual([other.id]);
    expect(only.missingSlots).toEqual([]);
  });

  it('refuse une liste d’identifiants invalide, et répond 404 pour une semaine inconnue', async () => {
    await request(asAdmin.getHttpServer())
      .get(`/api/weeks/${weekIds[1]}/generation-check?promotionIds=abc`)
      .expect(400);
    await request(asAdmin.getHttpServer()).get('/api/weeks/999999999/generation-check').expect(404);
  });
});
