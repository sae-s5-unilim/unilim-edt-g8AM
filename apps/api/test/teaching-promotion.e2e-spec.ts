import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Teaching, TeachingPlanning } from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Enseignement sur toute l'année d'une promotion (EE1A pour BUT1) : il n'a pas de semestre, et le
 * calendrier prévisionnel ne montre que sa promotion. Données créées pour le test et supprimées.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `test-admin-promo-${tag}`;

let asAdmin: INestApplication<App>;
const ids = {
  yearId: 0,
  otherYearId: 0,
  semester1: 0,
  but1: 0,
  but2: 0,
  otherPromotion: 0,
  /** Créneaux pour BUT1 seulement. */
  ofBut1: 0,
  /** Créneaux pour BUT1 et BUT2. */
  shared: 0,
};

beforeAll(async () => {
  await prisma.user.create({
    data: {
      username: admin,
      email: `${admin}@example.com`,
      firstName: 'Test',
      lastName: tag,
      acronym: `P${tag.slice(0, 2)}`,
      role: 'ADMIN',
    },
  });

  const year = await prisma.year.create({
    data: {
      name: `Toute l'année ${tag}`,
      periodicity: 'SEMESTER',
      periods: { create: [{ number: 1 }, { number: 2 }, { number: 3 }, { number: 4 }] },
      weeks: { create: [{ name: 'S01', number: 1 }] },
    },
    include: { periods: { orderBy: { number: 'asc' } }, weeks: true },
  });
  ids.yearId = year.id;
  ids.semester1 = year.periods[0]!.id;
  const weekId = year.weeks[0]!.id;

  const promotion = (name: string, periods: number[]) =>
    prisma.promotion.create({
      data: {
        yearId: year.id,
        name: `${name} ${tag}`,
        periods: { create: periods.map((i) => ({ periodId: year.periods[i]!.id })) },
        groups: { create: { name: 'G1', subgroups: { create: [{ name: 'G1A' }] } } },
      },
      include: { groups: { include: { subgroups: true } } },
    });
  const but1 = await promotion('BUT1', [0, 1]);
  const but2 = await promotion('BUT2', [2, 3]);
  ids.but1 = but1.id;
  ids.but2 = but2.id;

  const teaching = (code: string) =>
    prisma.teaching.create({
      data: {
        yearId: year.id,
        title: code,
        apogeeCode: `${code}${tag}`.slice(0, 10),
        cmHoursInitial: 0,
        tdHoursInitial: 2,
        tpHoursInitial: 0,
      },
    });
  ids.ofBut1 = (await teaching('A')).id;
  ids.shared = (await teaching('B')).id;

  const slot = (teachingId: number, audience: { groupId?: number; subgroupId?: number }) =>
    prisma.slot.create({
      data: { weekId, teachingId, courseType: 'TD', durationMinutes: 60, ...audience },
    });
  await slot(ids.ofBut1, { groupId: but1.groups[0]!.id });
  await slot(ids.ofBut1, { subgroupId: but1.groups[0]!.subgroups[0]!.id });
  await slot(ids.shared, { groupId: but1.groups[0]!.id });
  await slot(ids.shared, { groupId: but2.groups[0]!.id });
  await slot(ids.shared, { subgroupId: but2.groups[0]!.subgroups[0]!.id });

  const other = await prisma.year.create({
    data: { name: `Autre toute l'année ${tag}`, periodicity: 'SEMESTER' },
  });
  ids.otherYearId = other.id;
  ids.otherPromotion = (
    await prisma.promotion.create({ data: { yearId: other.id, name: `BUT1 ${tag}` } })
  ).id;

  asAdmin = await createTestApp(admin);
});

afterAll(async () => {
  await prisma.slot.deleteMany({ where: { week: { yearId: ids.yearId } } });
  await prisma.year.deleteMany({ where: { id: { in: [ids.yearId, ids.otherYearId] } } });
  await prisma.user.deleteMany({ where: { username: admin } });
  await asAdmin.close();
  await prisma.$disconnect();
});

const newTeaching = (body: Record<string, unknown>) =>
  request(asAdmin.getHttpServer())
    .post(`/api/years/${ids.yearId}/teachings`)
    .send({
      apogeeCode: `N${unique()}`.slice(0, 10),
      title: 'Nouveau',
      cm: { initial: 0 },
      td: { initial: 1 },
      tp: { initial: 0 },
      ...body,
    });

describe("Enseignement sur toute l'année d'une promotion", () => {
  it('se crée avec sa promotion et sans semestre', async () => {
    const res = await newTeaching({ promotionId: ids.but1 }).expect(201);
    expect(bodyOf<Teaching>(res)).toMatchObject({ periodId: null, promotionId: ids.but1 });
  });

  it('refuse un semestre et une promotion à la fois', async () => {
    await newTeaching({ periodId: ids.semester1, promotionId: ids.but1 }).expect(400);
  });

  it("refuse la promotion d'une autre année", async () => {
    const res = await newTeaching({ promotionId: ids.otherPromotion }).expect(400);
    expect(JSON.stringify(res.body)).toContain("n'appartient pas à l'année");
  });

  it('choisir une promotion retire le semestre, et inversement', async () => {
    const created = bodyOf<Teaching>(await newTeaching({ periodId: ids.semester1 }).expect(201));

    const toYear = await request(asAdmin.getHttpServer())
      .patch(`/api/teachings/${created.id}`)
      .send({ promotionId: ids.but1 })
      .expect(200);
    expect(bodyOf<Teaching>(toYear)).toMatchObject({ periodId: null, promotionId: ids.but1 });

    const toSemester = await request(asAdmin.getHttpServer())
      .patch(`/api/teachings/${created.id}`)
      .send({ periodId: ids.semester1 })
      .expect(200);
    expect(bodyOf<Teaching>(toSemester)).toMatchObject({
      periodId: ids.semester1,
      promotionId: null,
    });
  });

  it('refuse (409) de rattacher à BUT1 un enseignement qui a des créneaux pour BUT2', async () => {
    const res = await request(asAdmin.getHttpServer())
      .patch(`/api/teachings/${ids.shared}`)
      .send({ promotionId: ids.but1 })
      .expect(409);
    expect(JSON.stringify(res.body)).toContain(`2 créneaux pour BUT2 ${tag}`);
    const unchanged = await prisma.teaching.findUniqueOrThrow({ where: { id: ids.shared } });
    expect(unchanged.promotionId).toBeNull();
  });

  it('ne montre que sa promotion dans le calendrier prévisionnel', async () => {
    const before = await request(asAdmin.getHttpServer())
      .get(`/api/teachings/${ids.ofBut1}/planning`)
      .expect(200);
    const promotionsOf = (planning: TeachingPlanning) =>
      [...new Set(planning.weeks[0]!.groups.map((audience) => audience.promotionId))].sort();
    expect(promotionsOf(bodyOf<TeachingPlanning>(before))).toEqual(
      [ids.but1, ids.but2].sort((a, b) => a - b),
    );

    await request(asAdmin.getHttpServer())
      .patch(`/api/teachings/${ids.ofBut1}`)
      .send({ promotionId: ids.but1 })
      .expect(200);
    const after = await request(asAdmin.getHttpServer())
      .get(`/api/teachings/${ids.ofBut1}/planning`)
      .expect(200);
    expect(promotionsOf(bodyOf<TeachingPlanning>(after))).toEqual([ids.but1]);
  });

  it("garde la promotion quand on duplique l'année", async () => {
    const res = await request(asAdmin.getHttpServer())
      .post(`/api/years/${ids.yearId}/clone`)
      .send({ name: `Copie toute l'année ${tag}` })
      .expect(201);
    const copyId = (res.body as { id: number }).id;
    try {
      const copy = await prisma.teaching.findFirstOrThrow({
        where: { yearId: copyId, title: 'A' },
        include: { promotion: true },
      });
      expect(copy.promotion?.name).toBe(`BUT1 ${tag}`);
      expect(copy.promotion?.yearId).toBe(copyId);
    } finally {
      await prisma.slot.deleteMany({ where: { week: { yearId: copyId } } });
      await prisma.year.delete({ where: { id: copyId } });
    }
  });
});
