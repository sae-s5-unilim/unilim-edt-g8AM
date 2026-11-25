import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { TeacherTeachingAssignment, Teaching, TeachingRoom } from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Volumes horaires déduits du prévisionnel et rattachements d'un enseignement (salles,
 * enseignants), sur des données créées pour le test et supprimées à la fin.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `test-admin-${tag}`;
const zola = `test-zola-${tag}`;
const alain = `test-alain-${tag}`;
const ailleurs = `test-ailleurs-${tag}`;

let asAdmin: INestApplication<App>;
const ids = {
  yearId: 0,
  otherYearId: 0,
  planned: 0,
  unplanned: 0,
  zola: 0,
  alain: 0,
  ailleurs: 0,
  roomA: 0,
  roomB: 0,
};

beforeAll(async () => {
  const users: Record<string, number> = {};
  for (const [username, role, acronym, lastName] of [
    [admin, 'ADMIN', 'E1', tag],
    [zola, 'VIEWER', 'E2', `Zola ${tag}`],
    [alain, 'VIEWER', 'E3', `Alain ${tag}`],
    [ailleurs, 'VIEWER', 'E4', `Ailleurs ${tag}`],
  ] as const) {
    const user = await prisma.user.create({
      data: {
        username,
        email: `${username}@example.com`,
        firstName: 'Test',
        lastName,
        acronym: `${acronym}${tag.slice(0, 1)}`,
        role,
      },
    });
    users[username] = user.id;
  }

  const year = await prisma.year.create({
    data: {
      name: `Enseignements ${tag}`,
      periodicity: 'SEMESTER',
      weeks: { create: [{ name: 'S01', number: 1 }] },
      promotions: { create: { name: `BUT1 ${tag}` } },
      teachings: {
        create: [
          {
            title: 'Avec prévisionnel',
            apogeeCode: `P${tag}`,
            cmHoursInitial: 99,
            cmHoursContinued: 5,
            tdHoursInitial: 99,
            tpHoursInitial: 99,
          },
          {
            title: 'Sans prévisionnel',
            apogeeCode: `S${tag}`,
            cmHoursInitial: 10,
            cmHoursContinued: 2,
            tdHoursInitial: 8,
            tpHoursInitial: 6,
          },
        ],
      },
    },
    include: { weeks: true, promotions: true, teachings: { orderBy: { id: 'asc' } } },
  });
  ids.yearId = year.id;
  ids.planned = year.teachings[0]!.id;
  ids.unplanned = year.teachings[1]!.id;
  const weekId = year.weeks[0]!.id;
  const promotionId = year.promotions[0]!.id;

  const createGroup = (name: string) =>
    prisma.group.create({
      data: {
        promotionId,
        name,
        subgroups: { create: [{ name: `${name}1` }, { name: `${name}2` }] },
      },
      include: { subgroups: { orderBy: { name: 'asc' } } },
    });
  const groupA = await createGroup('A');
  const groupB = await createGroup('B');

  const other = await prisma.year.create({
    data: { name: `Autre ${tag}`, periodicity: 'SEMESTER' },
  });
  ids.otherYearId = other.id;

  ids.zola = (await prisma.teacher.create({ data: { userId: users[zola]!, yearId: year.id } })).id;
  ids.alain = (
    await prisma.teacher.create({ data: { userId: users[alain]!, yearId: year.id } })
  ).id;
  ids.ailleurs = (
    await prisma.teacher.create({ data: { userId: users[ailleurs]!, yearId: other.id } })
  ).id;

  // CM : 3 h pour la promotion et 1 h pour le groupe A → 4 h vues par un étudiant du groupe A.
  // TD : 30 min pour la promotion, 2 h pour A, 1 h pour B → 2,5 h.
  // TP : 3 h pour A1, 1 h pour A2 → 3 h.
  const slot = (
    courseType: 'CM' | 'TD' | 'TP',
    durationMinutes: number,
    audience: { promotionId?: number; groupId?: number; subgroupId?: number },
    teacherIds: number[] = [],
  ) =>
    prisma.slot.create({
      data: {
        weekId,
        teachingId: ids.planned,
        courseType,
        durationMinutes,
        ...audience,
        teachers: { create: teacherIds.map((teacherId) => ({ teacherId })) },
      },
    });
  await slot('CM', 90, { promotionId }, [ids.zola]);
  await slot('CM', 90, { promotionId }, [ids.zola, ids.alain]);
  await slot('CM', 60, { groupId: groupA.id });
  await slot('TD', 30, { promotionId });
  await slot('TD', 120, { groupId: groupA.id }, [ids.alain]);
  await slot('TD', 60, { groupId: groupB.id });
  await slot('TP', 180, { subgroupId: groupA.subgroups[0]!.id }, [ids.zola]);
  await slot('TP', 60, { subgroupId: groupA.subgroups[1]!.id });

  // Créées l'une après l'autre : la salle A a le plus petit identifiant
  for (const name of ['A', 'B'] as const) {
    const room = await prisma.room.create({
      data: {
        name: `Salle ens ${name} ${tag}`,
        seatCapacity: 20,
        computerCapacity: 0,
        examCapacity: 10,
      },
    });
    ids[name === 'A' ? 'roomA' : 'roomB'] = room.id;
  }

  asAdmin = await createTestApp(admin);
});

afterAll(async () => {
  await prisma.slot.deleteMany({ where: { week: { yearId: ids.yearId } } });
  await prisma.year.deleteMany({ where: { id: { in: [ids.yearId, ids.otherYearId] } } });
  await prisma.room.deleteMany({ where: { id: { in: [ids.roomA, ids.roomB] } } });
  await prisma.user.deleteMany({ where: { username: { in: [admin, zola, alain, ailleurs] } } });
  await asAdmin.close();
  await prisma.$disconnect();
});

describe('Volumes horaires d’un enseignement', () => {
  it('compte les heures du prévisionnel vues par un étudiant, et garde les volumes continus', async () => {
    const res = await request(asAdmin.getHttpServer())
      .get(`/api/years/${ids.yearId}/teachings`)
      .expect(200);
    const teachings = bodyOf<Teaching[]>(res);
    expect(teachings.map((teaching) => teaching.id)).toEqual([ids.planned, ids.unplanned]);
    expect(teachings[0]).toMatchObject({
      cm: { initial: 4, continued: 5 },
      td: { initial: 2.5, continued: null },
      tp: { initial: 3, continued: null },
    });
    // Sans créneau, les volumes saisis
    expect(teachings[1]).toMatchObject({
      cm: { initial: 10, continued: 2 },
      td: { initial: 8, continued: null },
      tp: { initial: 6, continued: null },
    });
  });

  it('rend les mêmes volumes pour un seul enseignement', async () => {
    const res = await request(asAdmin.getHttpServer())
      .get(`/api/teachings/${ids.planned}`)
      .expect(200);
    expect(bodyOf<Teaching>(res)).toMatchObject({
      cm: { initial: 4, continued: 5 },
      td: { initial: 2.5, continued: null },
      tp: { initial: 3, continued: null },
    });
  });
});

describe('Enseignants d’un enseignement', () => {
  it('les tire du prévisionnel, une fois par type, triés par type puis par nom', async () => {
    const res = await request(asAdmin.getHttpServer())
      .get(`/api/teachings/${ids.planned}/teachers`)
      .expect(200);
    const assignments = bodyOf<TeacherTeachingAssignment[]>(res);
    expect(assignments.map((a) => [a.courseType, a.teacherId])).toEqual([
      ['CM', ids.alain],
      ['CM', ids.zola],
      ['TD', ids.alain],
      ['TP', ids.zola],
    ]);
    expect(assignments[0]).toEqual({
      teacherId: ids.alain,
      teachingId: ids.planned,
      courseType: 'CM',
      hours: null,
      teacher: {
        id: ids.alain,
        userId: expect.any(Number) as number,
        acronym: `E3${tag.slice(0, 1)}`,
        firstName: 'Test',
        lastName: `Alain ${tag}`,
      },
    });
  });

  it('rend ceux de toute l’année, triés par enseignement puis par nom', async () => {
    const res = await request(asAdmin.getHttpServer())
      .get(`/api/years/${ids.yearId}/teacher-teachings`)
      .expect(200);
    expect(
      bodyOf<TeacherTeachingAssignment[]>(res).map((a) => [a.teachingId, a.teacherId]),
    ).toEqual([
      [ids.planned, ids.alain],
      [ids.planned, ids.alain],
      [ids.planned, ids.zola],
      [ids.planned, ids.zola],
    ]);
  });

  it('sans prévisionnel, rend les rattachements déclarés, avec leurs heures', async () => {
    const res = await request(asAdmin.getHttpServer())
      .put(`/api/teachings/${ids.unplanned}/teachers`)
      .send({
        assignments: [
          { teacherId: ids.zola, courseType: 'TD', hours: 12 },
          { teacherId: ids.alain, courseType: 'CM' },
        ],
      })
      .expect(200);
    const assignments = bodyOf<TeacherTeachingAssignment[]>(res);
    expect(assignments.map((a) => [a.courseType, a.teacherId, a.hours])).toEqual([
      ['CM', ids.alain, null],
      ['TD', ids.zola, 12],
    ]);
    expect(assignments[0]?.teacher).toMatchObject({ id: ids.alain, yearId: ids.yearId });
  });

  it('accepte encore une simple liste d’enseignants, rattachés en TD', async () => {
    const res = await request(asAdmin.getHttpServer())
      .put(`/api/teachings/${ids.unplanned}/teachers`)
      .send({ teacherIds: [ids.zola] })
      .expect(200);
    expect(
      bodyOf<TeacherTeachingAssignment[]>(res).map((a) => [a.courseType, a.teacherId, a.hours]),
    ).toEqual([['TD', ids.zola, null]]);
  });

  it('refuse un enseignant inconnu ou d’une autre année', async () => {
    const server = asAdmin.getHttpServer();
    const unknown = await request(server)
      .put(`/api/teachings/${ids.unplanned}/teachers`)
      .send({ teacherIds: [ids.zola, 999999] })
      .expect(404);
    expect(unknown.body).toMatchObject({
      message: 'Un ou plusieurs enseignants sont introuvables.',
    });
    const alien = await request(server)
      .put(`/api/teachings/${ids.unplanned}/teachers`)
      .send({ teacherIds: [ids.ailleurs] })
      .expect(400);
    expect(alien.body).toMatchObject({
      message: "L'enseignant n'appartient pas à la même année que l'enseignement.",
    });
  });
});

describe('Salles possibles d’un enseignement', () => {
  it('remplace la liste, triée par type puis par salle', async () => {
    const server = asAdmin.getHttpServer();
    await request(server)
      .put(`/api/teachings/${ids.unplanned}/rooms`)
      .send([{ roomId: ids.roomA, courseType: 'CM' }])
      .expect(200);
    const res = await request(server)
      .put(`/api/teachings/${ids.unplanned}/rooms`)
      .send([
        { roomId: ids.roomB, courseType: 'TP' },
        { roomId: ids.roomB, courseType: 'CM' },
        { roomId: ids.roomA, courseType: 'TP' },
      ])
      .expect(200);
    expect(bodyOf<TeachingRoom[]>(res)).toEqual([
      { roomId: ids.roomB, courseType: 'CM' },
      { roomId: ids.roomA, courseType: 'TP' },
      { roomId: ids.roomB, courseType: 'TP' },
    ]);
  });

  it('renvoie 404 pour un enseignement inconnu', async () => {
    await request(asAdmin.getHttpServer()).get('/api/teachings/999999/rooms').expect(404);
  });
});
