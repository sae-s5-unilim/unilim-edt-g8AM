import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { YearService } from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Service des enseignants (#384) : un enseignant à deux ressources, une ressource partagée, un
 * cours qui prend ses enseignants dans son créneau prévisionnel, et un cours en attente qui ne
 * compte pas.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `svc-admin-${tag}`;
const viewer = `svc-viewer-${tag}`;
const prof1 = `svc-prof1-${tag}`;
const prof2 = `svc-prof2-${tag}`;

let asAdmin: INestApplication<App>;
let asViewer: INestApplication<App>;
let asProf2: INestApplication<App>;

/** 0 tant que les données n'existent pas : un nettoyage après échec ne touche aucune ligne. */
let yearId = 0;
let otherYearTeachingId = 0;
let otherYearId = 0;
let teaching1 = 0;
let teaching2 = 0;
let teacher1 = 0;
let teacher2 = 0;

beforeAll(async () => {
  const users: Record<string, number> = {};
  for (const [username, role, acronym] of [
    [admin, 'ADMIN', 'S1'],
    [viewer, 'VIEWER', 'S2'],
    [prof1, 'VIEWER', 'S3'],
    [prof2, 'VIEWER', 'S4'],
  ] as const) {
    users[username] = (
      await prisma.user.create({
        data: {
          username,
          email: `${username}@example.com`,
          firstName: 'Test',
          lastName: `${acronym}-${tag}`,
          acronym: `${acronym.slice(1)}${tag.slice(0, 2)}`,
          role,
        },
      })
    ).id;
  }

  const year = await prisma.year.create({
    data: {
      name: `Service ${tag}`,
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
        create: [
          {
            title: 'R1.01 Service',
            apogeeCode: `A${tag.slice(0, 8)}`,
            cmHoursInitial: 10,
            tdHoursInitial: 10,
            tpHoursInitial: 10,
          },
          {
            title: 'R1.02 Service',
            apogeeCode: `B${tag.slice(0, 8)}`,
            cmHoursInitial: 10,
            tdHoursInitial: 10,
            tpHoursInitial: 10,
          },
        ],
      },
    },
    include: { weeks: true, promotions: true, teachings: true },
  });
  yearId = year.id;
  const week = (n: number): number => year.weeks.find((w) => w.number === n)!.id;
  const promotionId = year.promotions[0]!.id;
  teaching1 = year.teachings.find((t) => t.title === 'R1.01 Service')!.id;
  teaching2 = year.teachings.find((t) => t.title === 'R1.02 Service')!.id;

  teacher1 = (
    await prisma.teacher.create({ data: { userId: users[prof1]!, yearId, status: 'STAFF' } })
  ).id;
  teacher2 = (
    await prisma.teacher.create({
      data: { userId: users[prof2]!, yearId, status: 'RESEARCHER' },
    })
  ).id;
  await prisma.teacherTeaching.create({
    data: { teacherId: teacher1, teachingId: teaching2, courseType: 'TD', hours: 12 },
  });

  const placed = (n: number, start: string) => ({
    weekId: week(n),
    promotionId,
    weekday: 'MONDAY' as const,
    startTime: new Date(`1970-01-01T${start}:00Z`),
  });
  // Semaine 1 : un CM de R1.01 à deux enseignants.
  await prisma.timetableEntry.create({
    data: {
      ...placed(1, '08:00'),
      teachingId: teaching1,
      courseType: 'CM',
      durationMinutes: 120,
      teachers: { create: [{ teacherId: teacher1 }, { teacherId: teacher2 }] },
    },
  });
  // Semaine 2 : un TD de R1.02 pour le premier enseignant.
  await prisma.timetableEntry.create({
    data: {
      ...placed(2, '10:00'),
      teachingId: teaching2,
      courseType: 'TD',
      durationMinutes: 90,
      teachers: { create: [{ teacherId: teacher1 }] },
    },
  });
  // Semaine 2 : un TP sans enseignant à lui, dont le créneau prévisionnel a le second enseignant.
  const slot = await prisma.slot.create({
    data: {
      weekId: week(2),
      teachingId: teaching1,
      courseType: 'TP',
      durationMinutes: 180,
      promotionId,
      teachers: { create: [{ teacherId: teacher2 }] },
    },
  });
  await prisma.timetableEntry.create({
    data: {
      ...placed(2, '14:00'),
      slotId: slot.id,
      teachingId: teaching1,
      courseType: 'TP',
      durationMinutes: 180,
    },
  });
  // Semaine 3 : un cours en attente (sans jour) : il ne compte pas.
  await prisma.timetableEntry.create({
    data: {
      weekId: week(3),
      promotionId,
      teachingId: teaching1,
      courseType: 'TD',
      durationMinutes: 120,
      teachers: { create: [{ teacherId: teacher1 }] },
    },
  });

  const other = await prisma.year.create({
    data: {
      name: `Service autre ${tag}`,
      periodicity: 'SEMESTER',
      teachings: {
        create: {
          title: 'Autre année',
          apogeeCode: `C${tag.slice(0, 8)}`,
          cmHoursInitial: 0,
          tdHoursInitial: 0,
          tpHoursInitial: 0,
        },
      },
    },
    include: { teachings: true },
  });
  otherYearId = other.id;
  otherYearTeachingId = other.teachings[0]!.id;

  asAdmin = await createTestApp(admin);
  asViewer = await createTestApp(viewer);
  asProf2 = await createTestApp(prof2);
});

afterAll(async () => {
  await prisma.timetableEntryTeacher.deleteMany({ where: { teacher: { yearId } } });
  await prisma.slotTeacher.deleteMany({ where: { teacher: { yearId } } });
  await prisma.teacher.deleteMany({ where: { yearId } });
  await prisma.year.deleteMany({ where: { id: { in: [yearId, otherYearId] } } });
  await prisma.user.deleteMany({ where: { username: { in: [admin, viewer, prof1, prof2] } } });
  await asAdmin?.close();
  await asViewer?.close();
  await asProf2?.close();
  await prisma.$disconnect();
});

const service = async (query = ''): Promise<YearService> =>
  bodyOf<YearService>(
    await request(asAdmin.getHttpServer()).get(`/api/years/${yearId}/service${query}`).expect(200),
  );

describe('GET /years/:yearId/service', () => {
  it('rend le service de chaque enseignant, par ressource et par semaine', async () => {
    const body = await service();
    expect(body.scope).toBe('all');
    expect(body.weeks.map((w) => w.weekNumber)).toEqual([1, 2, 3]);
    const byId = new Map(body.teachers.map((t) => [t.teacherId, t]));

    // Premier enseignant : CM 2 h (3 h éq. TD) + TD 1,5 h ; le cours en attente ne compte pas.
    const t1 = byId.get(teacher1)!;
    expect(t1.hours).toMatchObject({ CM: 2, TD: 1.5, TP: 0, total: 3.5, equivalentTd: 4.5 });
    expect(t1.dueHours).toBe(384);
    expect(t1.teachings.map((t) => t.teachingId).sort()).toEqual([teaching1, teaching2].sort());
    expect(t1.teachings.find((t) => t.teachingId === teaching2)?.planned).toEqual([
      { courseType: 'TD', hours: 12 },
    ]);
    expect(
      t1.teachings.find((t) => t.teachingId === teaching1)?.otherTeachers.map((t) => t.teacherId),
    ).toEqual([teacher2]);
    expect(t1.weeks.map((w) => [w.weekNumber, w.hours.equivalentTd])).toEqual([
      [1, 3],
      [2, 1.5],
    ]);

    // Second enseignant : le CM partagé, et le TP pris dans son créneau prévisionnel.
    const t2 = byId.get(teacher2)!;
    expect(t2.hours).toMatchObject({ CM: 2, TP: 3, total: 5, equivalentTd: 5 });
    expect(t2.dueHours).toBe(192);
    expect(t2.extraHours).toBe(0);
  });

  it("filtré sur une ressource, ne garde qu'elle et ses enseignants", async () => {
    const body = await service(`?teachingId=${teaching2}`);
    expect(body.teachers.map((t) => t.teacherId)).toEqual([teacher1]);
    expect(body.teachers[0]?.hours.total).toBe(1.5);
    expect(body.teachers[0]?.serviceEquivalentTd).toBe(4.5);
  });

  it("refuse une ressource d'une autre année, et une année inconnue", async () => {
    await request(asAdmin.getHttpServer())
      .get(`/api/years/${yearId}/service?teachingId=${otherYearTeachingId}`)
      .expect(404);
    await request(asAdmin.getHttpServer()).get('/api/years/999999999/service').expect(404);
    await request(asAdmin.getHttpServer())
      .get(`/api/years/${yearId}/service?teachingId=abc`)
      .expect(400);
  });

  it("refuse un lecteur qui n'est pas enseignant de l'année", async () => {
    await request(asViewer.getHttpServer()).get(`/api/years/${yearId}/service`).expect(403);
  });

  it('ne montre à un enseignant connecté que son propre service', async () => {
    const res = await request(asProf2.getHttpServer())
      .get(`/api/years/${yearId}/service`)
      .expect(200);
    // La réponse dépend de la personne connectée : le navigateur ne doit pas la garder.
    expect(res.headers['cache-control']).toContain('no-store');
    const body = bodyOf<YearService>(res);
    expect(body.scope).toBe('self');
    expect(body.teachers.map((t) => t.teacherId)).toEqual([teacher2]);
    expect(body.teachers[0]?.hours.total).toBe(5);
    // Un enseignant d'une autre année n'y a pas droit.
    await request(asProf2.getHttpServer()).get(`/api/years/${otherYearId}/service`).expect(403);
  });
});
