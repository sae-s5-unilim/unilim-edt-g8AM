import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { PlacementOptions, TimetableEntry } from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Emploi du temps : lecture d'une semaine, ajout à la main, déplacement, créneaux possibles.
 *
 * Le jeu de données reprend la hiérarchie réelle : un CM pour la promotion, un TD pour le
 * groupe A, un TP pour son sous-groupe, et un TD pour un groupe B qui ne doit jamais
 * apparaître dans l'emploi du temps du groupe A.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `edt-admin-${tag}`;
const viewer = `edt-viewer-${tag}`;

let asAdmin: INestApplication<App>;
let asViewer: INestApplication<App>;

/**
 * Les identifiants valent 0 tant que les données du test n'existent pas : si la préparation
 * échoue, le nettoyage ne correspond à aucune ligne. Laissés indéfinis, Prisma les ignorerait
 * dans un `where` et la suppression porterait sur toute la table.
 */
let yearId = 0;
let weekId = 0;
let promotionId = 0;
let groupAId = 0;
let groupBId = 0;
let subgroupId = 0;
let teachingId = 0;
let roomId = 0;
const entries: Record<'cm' | 'tdA' | 'tp' | 'tdB', number> = { cm: 0, tdA: 0, tp: 0, tdB: 0 };

beforeAll(async () => {
  for (const [username, role, acronym] of [
    [admin, 'ADMIN', 'E1'],
    [viewer, 'VIEWER', 'E2'],
  ] as const) {
    await prisma.user.create({
      data: {
        username,
        email: `${username}@example.com`,
        firstName: 'Test',
        lastName: tag,
        acronym: `${acronym}${tag.slice(0, 1)}`,
        role,
      },
    });
  }

  const year = await prisma.year.create({
    data: {
      name: `EDT ${tag}`,
      periodicity: 'SEMESTER',
      weeks: { create: { name: 'S01', number: 1 } },
      promotions: { create: { name: `BUT1 ${tag}` } },
      teachings: {
        create: {
          title: 'Test EDT',
          apogeeCode: `E${tag.slice(0, 8)}`,
          cmHoursInitial: 10,
          tdHoursInitial: 10,
          tpHoursInitial: 10,
        },
      },
    },
    include: { weeks: true, promotions: true, teachings: true },
  });
  yearId = year.id;
  weekId = year.weeks[0]!.id;
  promotionId = year.promotions[0]!.id;
  teachingId = year.teachings[0]!.id;

  const groupA = await prisma.group.create({
    data: { promotionId, name: 'A', subgroups: { create: { name: 'A1', studentsCount: 12 } } },
    include: { subgroups: true },
  });
  groupAId = groupA.id;
  subgroupId = groupA.subgroups[0]!.id;
  groupBId = (await prisma.group.create({ data: { promotionId, name: 'B' } })).id;

  const room = await prisma.room.create({
    data: {
      name: `Salle EDT ${tag}`,
      seatCapacity: 30,
      computerCapacity: 0,
      examCapacity: 15,
    },
  });
  roomId = room.id;

  const base = { weekId, promotionId, teachingId, durationMinutes: 120 };
  entries.cm = (
    await prisma.timetableEntry.create({
      data: {
        ...base,
        courseType: 'CM',
        weekday: 'MONDAY',
        startTime: new Date('1970-01-01T08:00:00Z'),
      },
    })
  ).id;
  entries.tdA = (
    await prisma.timetableEntry.create({
      data: {
        ...base,
        courseType: 'TD',
        groupId: groupAId,
        weekday: 'TUESDAY',
        startTime: new Date('1970-01-01T10:00:00Z'),
      },
    })
  ).id;
  entries.tp = (
    await prisma.timetableEntry.create({
      data: {
        ...base,
        courseType: 'TP',
        subgroupId,
        weekday: 'WEDNESDAY',
        startTime: new Date('1970-01-01T14:00:00Z'),
      },
    })
  ).id;
  entries.tdB = (
    await prisma.timetableEntry.create({
      data: {
        ...base,
        courseType: 'TD',
        groupId: groupBId,
        weekday: 'THURSDAY',
        startTime: new Date('1970-01-01T08:00:00Z'),
      },
    })
  ).id;

  asAdmin = await createTestApp(admin);
  asViewer = await createTestApp(viewer);
});

afterAll(async () => {
  await prisma.year.deleteMany({ where: { id: yearId } });
  await prisma.room.deleteMany({ where: { id: roomId } });
  await prisma.user.deleteMany({ where: { username: { in: [admin, viewer] } } });
  await asAdmin.close();
  await asViewer.close();
  await prisma.$disconnect();
});

const list = async (params: string): Promise<TimetableEntry[]> =>
  bodyOf<TimetableEntry[]>(
    await request(asViewer.getHttpServer()).get(`/api/timetable-entries?${params}`).expect(200),
  );

describe('Lire l’emploi du temps d’une semaine', () => {
  it('exige une semaine et exactement un public', async () => {
    await request(asViewer.getHttpServer()).get('/api/timetable-entries').expect(400);
    await request(asViewer.getHttpServer())
      .get(`/api/timetable-entries?weekId=${weekId}`)
      .expect(400);
    await request(asViewer.getHttpServer())
      .get(`/api/timetable-entries?weekId=${weekId}&promotionId=${promotionId}&groupId=${groupAId}`)
      .expect(400);
  });

  it('pour une promotion, renvoie tous ses cours', async () => {
    const found = await list(`weekId=${weekId}&promotionId=${promotionId}`);
    expect(found.map((entry) => entry.id).sort()).toEqual(
      [entries.cm, entries.tdA, entries.tp, entries.tdB].sort(),
    );
  });

  it('pour un groupe, renvoie ses cours et les cours de promotion, pas ceux d’un autre groupe', async () => {
    const found = await list(`weekId=${weekId}&groupId=${groupAId}`);
    const ids = found.map((entry) => entry.id);
    expect(ids).toContain(entries.cm);
    expect(ids).toContain(entries.tdA);
    expect(ids).not.toContain(entries.tdB);
    // Le TP d'un sous-groupe ne concerne pas tout le groupe.
    expect(ids).not.toContain(entries.tp);
  });

  it('pour un sous-groupe, renvoie aussi les cours de son groupe et de sa promotion', async () => {
    const found = await list(`weekId=${weekId}&subgroupId=${subgroupId}`);
    const ids = found.map((entry) => entry.id);
    expect(ids).toContain(entries.tp);
    expect(ids).toContain(entries.tdA);
    expect(ids).toContain(entries.cm);
    expect(ids).not.toContain(entries.tdB);
  });

  it('renvoie les cours triés par jour puis par heure', async () => {
    const found = await list(`weekId=${weekId}&promotionId=${promotionId}`);
    const order = found.map((entry) => `${entry.weekday}-${entry.startTime ?? ''}`);
    expect([...order].sort()).not.toEqual(order); // MONDAY..THURSDAY n'est pas l'ordre alphabétique
    expect(found[0]!.id).toBe(entries.cm);
  });

  it('décrit chaque cours avec son enseignement, son public et ses heures', async () => {
    const [first] = await list(`weekId=${weekId}&promotionId=${promotionId}`);
    expect(first).toMatchObject({
      courseType: 'CM',
      weekday: 'MONDAY',
      startTime: '08:00',
      durationMinutes: 120,
      promotionId,
      groupId: null,
      subgroupId: null,
      rooms: [],
      teachers: [],
    });
    expect(first!.teaching.apogeeCode).toBe(`E${tag.slice(0, 8)}`);
  });
});

describe('Ajouter un cours à la main', () => {
  it('refuse un utilisateur sans droits', async () => {
    await request(asViewer.getHttpServer())
      .post(`/api/weeks/${weekId}/timetable-entries`)
      .send({ promotionId, teachingId, courseType: 'CM', durationMinutes: 90 })
      .expect(403);
  });

  it('crée un cours non posé dans la grille', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post(`/api/weeks/${weekId}/timetable-entries`)
      .send({ promotionId, teachingId, courseType: 'CM', durationMinutes: 90 })
      .expect(201);

    const created = bodyOf<TimetableEntry>(res);
    expect(created.weekday).toBeNull();
    expect(created.startTime).toBeNull();
    expect(created.slotId).toBeNull();

    await request(asAdmin.getHttpServer())
      .delete(`/api/timetable-entries/${created.id}`)
      .expect(204);
  });

  it('crée un cours posé, avec sa salle et ses enseignants', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post(`/api/weeks/${weekId}/timetable-entries`)
      .send({
        promotionId,
        groupId: groupAId,
        teachingId,
        courseType: 'TD',
        durationMinutes: 90,
        weekday: 'FRIDAY',
        startTime: '13:30',
        roomIds: [roomId],
      })
      .expect(201);

    const created = bodyOf<TimetableEntry>(res);
    expect(created.rooms.map((room) => room.id)).toEqual([roomId]);
    expect(created.startTime).toBe('13:30');

    await request(asAdmin.getHttpServer())
      .delete(`/api/timetable-entries/${created.id}`)
      .expect(204);
  });

  it('refuse un jour sans heure de début', async () => {
    await request(asAdmin.getHttpServer())
      .post(`/api/weeks/${weekId}/timetable-entries`)
      .send({
        promotionId,
        teachingId,
        courseType: 'CM',
        durationMinutes: 90,
        weekday: 'FRIDAY',
      })
      .expect(400);
  });

  it('refuse un cours qui viserait à la fois un groupe et un sous-groupe', async () => {
    await request(asAdmin.getHttpServer())
      .post(`/api/weeks/${weekId}/timetable-entries`)
      .send({
        promotionId,
        groupId: groupAId,
        subgroupId,
        teachingId,
        courseType: 'TD',
        durationMinutes: 90,
      })
      .expect(400);
  });
});

describe('Déplacer un cours', () => {
  it('change le jour et l’heure', async () => {
    const res = await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${entries.tdA}`)
      .send({ weekday: 'FRIDAY', startTime: '15:30' })
      .expect(200);

    const moved = bodyOf<TimetableEntry>(res);
    expect(moved.weekday).toBe('FRIDAY');
    expect(moved.startTime).toBe('15:30');

    // Remise en place pour les autres tests.
    await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${entries.tdA}`)
      .send({ weekday: 'TUESDAY', startTime: '10:00' })
      .expect(200);
  });

  it('retire un cours de la grille sans le supprimer', async () => {
    const res = await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${entries.tp}`)
      .send({ weekday: null, startTime: null })
      .expect(200);
    expect(bodyOf<TimetableEntry>(res).weekday).toBeNull();

    await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${entries.tp}`)
      .send({ weekday: 'WEDNESDAY', startTime: '14:00' })
      .expect(200);
  });

  it('remplace les salles envoyées', async () => {
    const res = await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${entries.cm}`)
      .send({ roomIds: [roomId] })
      .expect(200);
    expect(bodyOf<TimetableEntry>(res).rooms.map((room) => room.id)).toEqual([roomId]);

    const cleared = await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${entries.cm}`)
      .send({ roomIds: [] })
      .expect(200);
    expect(bodyOf<TimetableEntry>(cleared).rooms).toEqual([]);
  });

  it('refuse de déplacer sans heure de début', async () => {
    await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${entries.tdA}`)
      .send({ weekday: 'FRIDAY' })
      .expect(400);
  });

  it('refuse un utilisateur sans droits, et renvoie 404 pour un cours inconnu', async () => {
    await request(asViewer.getHttpServer())
      .patch(`/api/timetable-entries/${entries.tdA}`)
      .send({ weekday: 'FRIDAY', startTime: '15:30' })
      .expect(403);
    await request(asAdmin.getHttpServer())
      .patch('/api/timetable-entries/999999999')
      .send({ weekday: 'FRIDAY', startTime: '15:30' })
      .expect(404);
  });
});
describe('Créneaux où un cours peut être déplacé', () => {
  const options = async (timetableId: number): Promise<PlacementOptions> =>
    bodyOf<PlacementOptions>(
      await request(asAdmin.getHttpServer())
        .get(`/api/weeks/${weekId}/placement-options?timetableId=${timetableId}`)
        .expect(200),
    );

  it('rend la durée du cours et une grille indexée par jour', async () => {
    const { availability, durationMinutes } = await options(entries.tdA);
    expect(durationMinutes).toBe(120);
    expect(Object.keys(availability)).toEqual(['0', '1', '2', '3', '4', '5']);
  });

  it('ignore le cours déplacé lui-même', async () => {
    const { availability } = await options(entries.tdA);
    // Le TD du groupe A est mardi 10:00 : sa place actuelle doit rester libre pour lui.
    expect(availability[1]!['10:00']).toBe(true);
  });

  it('refuse un créneau pris par la promotion, accepte celui qui suit', async () => {
    const { availability } = await options(entries.tdA);
    // Le CM de promotion occupe le lundi de 08:00 à 10:00, et un cours de promotion occupe
    // tous ses groupes.
    expect(availability[0]!['08:00']).toBe(false);
    expect(availability[0]!['09:30']).toBe(false);
    // Commencer pile à la fin d'un autre cours n'est pas un conflit.
    expect(availability[0]!['10:00']).toBe(true);
  });

  it('refuse un créneau pris par un sous-groupe du groupe, pas par un autre groupe', async () => {
    const { availability } = await options(entries.tdA);
    // Le TP du sous-groupe A1 occupe le mercredi de 14:00 à 16:00 : il occupe aussi son groupe.
    expect(availability[2]!['14:00']).toBe(false);
    // Le TD du groupe B, jeudi 08:00, ne concerne pas le groupe A.
    expect(availability[3]!['08:00']).toBe(true);
  });

  it('ne propose que les créneaux où le cours tient avant la fermeture', async () => {
    const { availability } = await options(entries.tdA);
    // Deux heures de cours, fermeture à 19:30 en semaine : le dernier départ est 17:30.
    expect(availability[0]!['17:30']).toBe(true);
    expect(availability[0]!['18:00']).toBeUndefined();
    // Le samedi, fermeture à midi.
    expect(availability[5]!['10:00']).toBe(true);
    expect(availability[5]!['10:30']).toBeUndefined();
  });

  it('refuse un utilisateur sans droits, une demande sans cours et un cours inconnu', async () => {
    await request(asViewer.getHttpServer())
      .get(`/api/weeks/${weekId}/placement-options?timetableId=${entries.tdA}`)
      .expect(403);
    await request(asAdmin.getHttpServer())
      .get(`/api/weeks/${weekId}/placement-options`)
      .expect(400);
    await request(asAdmin.getHttpServer())
      .get(`/api/weeks/${weekId}/placement-options?timetableId=999999999`)
      .expect(404);
  });
});
