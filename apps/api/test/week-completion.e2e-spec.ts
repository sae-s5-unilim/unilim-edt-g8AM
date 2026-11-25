import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { WEEK_COMPLETED_MESSAGE, type TeacherHoursRow, type Week } from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Semaine réalisée : tant qu'elle l'est, son emploi du temps ne se modifie plus et ne se
 * génère plus, et seul l'export des heures dues la compte. Elle se rouvre à volonté (ADMIN).
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `wk-admin-${tag}`;
const viewer = `wk-viewer-${tag}`;
const teacherUser = `wk-teacher-${tag}`;

let asAdmin: INestApplication<App>;
let asViewer: INestApplication<App>;

/** Valent 0 tant que les données n'existent pas : le nettoyage ne vise alors aucune ligne. */
let yearId = 0;
let weekId = 0;
let otherWeekId = 0;
let promotionId = 0;
let teachingId = 0;
let teacherId = 0;
/** Cours en attente de la semaine (modifiable tant qu'elle n'est pas réalisée). */
let entryId = 0;
/** Créneau prévisionnel de la semaine, avec son cours placé, et créneau de l'autre semaine. */
let slotId = 0;
let slotEntryId = 0;
let otherSlotId = 0;

beforeAll(async () => {
  for (const [username, role, acronym] of [
    [admin, 'ADMIN', 'W1'],
    [viewer, 'VIEWER', 'W2'],
    [teacherUser, 'VIEWER', 'W3'],
  ] as const) {
    await prisma.user.create({
      data: {
        username,
        email: `${username}@example.com`,
        firstName: 'Test',
        lastName: tag,
        acronym,
        role,
      },
    });
  }

  const year = await prisma.year.create({
    data: {
      name: `Réalisée ${tag}`,
      periodicity: 'SEMESTER',
      weeks: {
        create: [
          { name: 'S01', number: 1 },
          { name: 'S02', number: 2 },
        ],
      },
      promotions: { create: { name: `BUT1 ${tag}` } },
      teachings: {
        create: {
          title: 'Test réalisée',
          apogeeCode: `R${tag.slice(0, 8)}`,
          cmHoursInitial: 10,
          tdHoursInitial: 10,
          tpHoursInitial: 10,
        },
      },
    },
    include: { weeks: { orderBy: { number: 'asc' } }, promotions: true, teachings: true },
  });
  yearId = year.id;
  weekId = year.weeks[0]!.id;
  otherWeekId = year.weeks[1]!.id;
  promotionId = year.promotions[0]!.id;
  teachingId = year.teachings[0]!.id;

  const teacherAccount = await prisma.user.findUniqueOrThrow({ where: { username: teacherUser } });
  teacherId = (await prisma.teacher.create({ data: { userId: teacherAccount.id, yearId } })).id;

  // Un cours de 1 h 30 par semaine, avec l'enseignant : l'export en dépend
  const entry = (week: number) =>
    prisma.timetableEntry.create({
      data: {
        weekId: week,
        teachingId,
        courseType: 'TD',
        promotionId,
        durationMinutes: 90,
        teachers: { create: { teacherId } },
      },
    });
  entryId = (await entry(weekId)).id;
  await entry(otherWeekId);

  // Un créneau prévisionnel par semaine ; celui de la semaine réalisée a son cours placé
  const slot = (week: number) =>
    prisma.slot.create({
      data: { weekId: week, teachingId, courseType: 'CM', durationMinutes: 60, promotionId },
    });
  slotId = (await slot(weekId)).id;
  otherSlotId = (await slot(otherWeekId)).id;
  slotEntryId = (
    await prisma.timetableEntry.create({
      data: {
        weekId,
        slotId,
        teachingId,
        courseType: 'CM',
        promotionId,
        durationMinutes: 60,
      },
    })
  ).id;

  asAdmin = await createTestApp(admin);
  asViewer = await createTestApp(viewer);
});

afterAll(async () => {
  // Les cours d'abord : la base refuse de supprimer un enseignant encore lié à un cours
  await prisma.timetableEntry.deleteMany({ where: { week: { yearId } } });
  await prisma.year.deleteMany({ where: { id: yearId } });
  await prisma.user.deleteMany({ where: { username: { in: [admin, viewer, teacherUser] } } });
  await asAdmin.close();
  await asViewer.close();
  await prisma.$disconnect();
});

const setCompleted = (app: INestApplication<App>, week: number, isCompleted: unknown) =>
  request(app.getHttpServer()).patch(`/api/weeks/${week}`).send({ isCompleted });

describe('Marquer une semaine comme réalisée', () => {
  it('se bascule à volonté, par un administrateur seulement', async () => {
    expect(
      bodyOf<Week>(await request(asAdmin.getHttpServer()).get(`/api/weeks/${weekId}`).expect(200))
        .isCompleted,
    ).toBe(false);

    await setCompleted(asViewer, weekId, true).expect(403);
    await setCompleted(asAdmin, weekId, 'oui').expect(400);
    await setCompleted(asAdmin, 999999999, true).expect(404);

    const done = bodyOf<Week>(await setCompleted(asAdmin, weekId, true).expect(200));
    expect(done).toMatchObject({ id: weekId, isCompleted: true });
    const listed = await request(asAdmin.getHttpServer())
      .get(`/api/years/${yearId}/weeks`)
      .expect(200);
    expect(bodyOf<Week[]>(listed).map(({ id, isCompleted }) => [id, isCompleted])).toEqual([
      [weekId, true],
      [otherWeekId, false],
    ]);

    // Rouverte, puis réalisée de nouveau : aucun verrou définitif
    await setCompleted(asAdmin, weekId, false).expect(200);
    await setCompleted(asAdmin, weekId, true).expect(200);
  });
});

describe('Une semaine réalisée ne se modifie plus', () => {
  const refuse = async (res: Promise<request.Response>) => {
    const response = await res;
    expect(response.status).toBe(409);
    expect(bodyOf<{ message: string }>(response).message).toBe(WEEK_COMPLETED_MESSAGE);
  };
  const timetable = (week: number) => `/api/weeks/${week}/timetable-entries`;

  it('refuse d’ajouter, modifier, dupliquer, supprimer ou reporter un cours', async () => {
    const http = asAdmin.getHttpServer();
    await refuse(
      request(http)
        .post(timetable(weekId))
        .send({ promotionId, teachingId, courseType: 'CM', durationMinutes: 60 }),
    );
    await refuse(
      request(http).patch(`/api/timetable-entries/${entryId}`).send({ durationMinutes: 120 }),
    );
    await refuse(request(http).post(`/api/timetable-entries/${entryId}/duplicate`));
    await refuse(
      request(http)
        .post(`/api/timetable-entries/${entryId}/postpone`)
        .send({ weekId: otherWeekId }),
    );
    await refuse(request(http).delete(`/api/timetable-entries/${entryId}`));
  });

  it('refuse de reporter vers une semaine réalisée un cours d’une autre semaine', async () => {
    const entryOfOpenWeek = await prisma.timetableEntry.findFirstOrThrow({
      where: { weekId: otherWeekId },
      select: { id: true },
    });

    await refuse(
      request(asAdmin.getHttpServer())
        .post(`/api/timetable-entries/${entryOfOpenWeek.id}/postpone`)
        .send({ weekId }),
    );
  });

  it('refuse de générer la semaine', async () => {
    await refuse(
      request(asAdmin.getHttpServer()).post('/api/generations').send({ weekId, promotionId }),
    );
  });

  it('laisse lire l’emploi du temps, et modifier une autre semaine', async () => {
    await request(asAdmin.getHttpServer())
      .get(`/api/timetable-entries?weekId=${weekId}&promotionId=${promotionId}`)
      .expect(200);
    await request(asAdmin.getHttpServer())
      .post(timetable(otherWeekId))
      .send({ promotionId, teachingId, courseType: 'CM', durationMinutes: 60 })
      .expect(201);
  });

  it('accepte de nouveau les modifications une fois la semaine rouverte', async () => {
    await setCompleted(asAdmin, weekId, false).expect(200);

    await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${entryId}`)
      .send({ durationMinutes: 120 })
      .expect(200);

    await setCompleted(asAdmin, weekId, true).expect(200);
  });
});

describe('Le prévisionnel d’une semaine réalisée ne se modifie plus', () => {
  const conflict = async (res: Promise<request.Response>, message: string) => {
    const response = await res;
    expect(response.status).toBe(409);
    expect(bodyOf<{ message: string }>(response).message).toBe(message);
  };

  it('refuse de modifier ou de supprimer un créneau, qui emporterait son cours placé', async () => {
    const http = asAdmin.getHttpServer();
    await conflict(
      request(http).patch(`/api/slots/${slotId}`).send({ durationMinutes: 90 }),
      WEEK_COMPLETED_MESSAGE,
    );
    await conflict(request(http).delete(`/api/slots/${slotId}`), WEEK_COMPLETED_MESSAGE);
    await request(http).delete('/api/slots/999999999').expect(404);

    const slot = await prisma.slot.findUniqueOrThrow({ where: { id: slotId } });
    expect(slot.durationMinutes).toBe(60);
    await prisma.timetableEntry.findUniqueOrThrow({ where: { id: slotEntryId } });
  });

  it('laisse modifier un créneau d’une semaine qui n’est pas réalisée', async () => {
    await request(asAdmin.getHttpServer())
      .patch(`/api/slots/${otherSlotId}`)
      .send({ durationMinutes: 90 })
      .expect(200);
  });

  it('refuse l’import CSV qui remplacerait les créneaux d’une semaine réalisée, sans rien écrire', async () => {
    const csv = [
      'nom;prenom;x;annee;semaine;matiere;cm;td;tp;groupe',
      ';;;1;1;Matière inconnue;0;1;0;0',
      ';;;1;2;Matière inconnue;0;1;0;0',
    ].join('\n');
    const upload = () =>
      request(asAdmin.getHttpServer())
        .post(`/api/years/${yearId}/slots/csv`)
        .attach('file', Buffer.from(csv, 'utf-8'), 'previsionnel.csv');
    await conflict(
      upload(),
      'Import refusé : la semaine S01 est marquée réalisée. Rouvrez-la ou retirez-la du fichier.',
    );
    await setCompleted(asAdmin, otherWeekId, true).expect(200);
    await conflict(
      upload(),
      'Import refusé : les semaines S01, S02 sont marquées réalisées. Rouvrez-les ou retirez-les du fichier.',
    );
    await setCompleted(asAdmin, otherWeekId, false).expect(200);

    // Ni matière créée, ni créneau remplacé, ni cours placé supprimé
    expect(await prisma.teaching.count({ where: { yearId } })).toBe(1);
    expect(await prisma.slot.count({ where: { id: { in: [slotId, otherSlotId] } } })).toBe(2);
    await prisma.timetableEntry.findUniqueOrThrow({ where: { id: slotEntryId } });
  });
});

describe('Export des heures dues', () => {
  it('ne compte que les semaines réalisées, même quand toutes sont demandées', async () => {
    const res = await request(asAdmin.getHttpServer())
      .get(`/api/years/${yearId}/teacher-hours?weekIds=${weekId}&weekIds=${otherWeekId}`)
      .expect(200);

    const rows = bodyOf<TeacherHoursRow[]>(res);
    expect(rows.length).toBeGreaterThan(0);
    expect([...new Set(rows.map((row) => row.weekId))]).toEqual([weekId]);

    // Une fois l'autre semaine réalisée, ses heures comptent aussi
    await setCompleted(asAdmin, otherWeekId, true).expect(200);
    const both = await request(asAdmin.getHttpServer())
      .get(`/api/years/${yearId}/teacher-hours?weekIds=${weekId}&weekIds=${otherWeekId}`)
      .expect(200);
    expect(new Set(bodyOf<TeacherHoursRow[]>(both).map((row) => row.weekId))).toEqual(
      new Set([weekId, otherWeekId]),
    );
  });
});
