import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type {
  ApiError,
  Availability,
  Group,
  Promotion,
  Room,
  Slot,
  Teacher,
  Teaching,
  Week,
  Year,
} from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

/** Corps d'une réponse, typé (supertest le type en `any`). */
const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Parcours des référentiels par l'API, sur une base vide ou déjà remplie : les tests créent
 * leurs propres comptes et données (suffixe unique) et les suppriment à la fin.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `test-admin-${tag}`;
const viewer = `test-viewer-${tag}`;

let asAdmin: INestApplication<App>;
let asViewer: INestApplication<App>;
const created = {
  roomIds: [] as number[],
  yearIds: [] as number[],
  categoryIds: [] as number[],
};

beforeAll(async () => {
  for (const [username, role, acronym] of [
    [admin, 'ADMIN', 'Y1'],
    [viewer, 'VIEWER', 'Y2'],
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
  asAdmin = await createTestApp(admin);
  asViewer = await createTestApp(viewer);
});

afterAll(async () => {
  await prisma.room.deleteMany({ where: { id: { in: created.roomIds } } });
  await prisma.year.deleteMany({ where: { id: { in: created.yearIds } } });
  // Après les années : une catégorie encore attribuée ne se supprime pas.
  await prisma.teacherCategory.deleteMany({ where: { id: { in: created.categoryIds } } });
  await prisma.user.deleteMany({ where: { username: { in: [admin, viewer] } } });
  await asAdmin.close();
  await asViewer.close();
  await prisma.$disconnect();
});

describe('Authentification bouchonnée et rôles', () => {
  it('GET /api/auth/me renvoie l’utilisateur désigné par DEV_USER', async () => {
    const res = await request(asViewer.getHttpServer()).get('/api/auth/me').expect(200);
    expect(res.body).toMatchObject({ username: viewer, role: 'VIEWER' });
    expect(res.body).not.toHaveProperty('passwordHash');
  });

  it('un compte « Consultation » lit mais ne modifie pas', async () => {
    await request(asViewer.getHttpServer()).get('/api/rooms').expect(200);
    const res = await request(asViewer.getHttpServer())
      .post('/api/rooms')
      .send({ name: `X${tag}`, seatCapacity: 1, computerCapacity: 0, examCapacity: 1 })
      .expect(403);
    expect(bodyOf<ApiError>(res).message).toBe('Accès refusé : droits insuffisants');
  });
});

describe('Salles', () => {
  it('crée, refuse un doublon, modifie, puis gère les disponibilités', async () => {
    const server = asAdmin.getHttpServer();
    const body = { name: `T${tag}`, seatCapacity: 30, computerCapacity: 15, examCapacity: 30 };

    const room = (await request(server).post('/api/rooms').send(body).expect(201)).body as Room;
    created.roomIds.push(room.id);
    expect(room).toMatchObject(body);

    const duplicate = await request(server).post('/api/rooms').send(body).expect(409);
    expect(bodyOf<ApiError>(duplicate).message).toBe('Cet élément existe déjà');

    const updated = await request(server)
      .patch(`/api/rooms/${room.id}`)
      .send({ seatCapacity: 32 })
      .expect(200);
    expect(bodyOf<Room>(updated).seatCapacity).toBe(32);

    const year = (
      await request(server)
        .post('/api/years')
        .send({ name: `test-${tag}`, periodicity: 'SEMESTER', weekCount: 2 })
    ).body as Year;
    created.yearIds.push(year.id);

    const invalid = await request(server)
      .post(`/api/rooms/${room.id}/availabilities`)
      .send({ yearId: year.id, weekday: 'MONDAY', startTime: '14:00', endTime: '08:00' })
      .expect(400);
    expect(bodyOf<ApiError>(invalid).details?.[0]?.path).toBe('endTime');

    await request(server)
      .post(`/api/rooms/${room.id}/availabilities`)
      .send({
        yearId: year.id,
        weekday: 'TUESDAY',
        startTime: '17:30',
        endTime: '19:30',
        kind: 'AVAILABLE',
      })
      .expect(201);
    const list = await request(server)
      .get(`/api/rooms/${room.id}/availabilities?yearId=${year.id}`)
      .expect(200);
    const availabilities = bodyOf<Availability[]>(list);
    expect(availabilities).toHaveLength(2);
    expect(availabilities.every(({ weekId }) => typeof weekId === 'number')).toBe(true);
    expect(availabilities.every(({ recurrent }) => recurrent === true)).toBe(true);
    const seriesId = availabilities[0]?.seriesId;
    expect(seriesId).toBeDefined();
    expect(availabilities.every((a) => a.seriesId === seriesId)).toBe(true);
    expect(availabilities).toEqual([
      expect.objectContaining({
        weekday: 'TUESDAY',
        startTime: '17:30',
        endTime: '19:30',
        kind: 'AVAILABLE',
        recurrent: true,
        seriesId,
      }),
      expect.objectContaining({
        weekday: 'TUESDAY',
        startTime: '17:30',
        endTime: '19:30',
        kind: 'AVAILABLE',
        recurrent: true,
        seriesId,
      }),
    ]);

    // Conflit : règle opposée (UNAVAILABLE) sur la même plage
    const conflictRes = await request(server)
      .post(`/api/rooms/${room.id}/availabilities`)
      .send({
        yearId: year.id,
        weekday: 'TUESDAY',
        startTime: '18:00',
        endTime: '20:00',
        kind: 'UNAVAILABLE',
      })
      .expect(409);
    expect(bodyOf<ApiError>(conflictRes).message).toContain('Conflit de disponibilité');

    // Modification de toute la série
    const updatedSeries = await request(server)
      .patch(`/api/room-availabilities/series/${seriesId}`)
      .send({ weekday: 'WEDNESDAY', startTime: '14:00', endTime: '16:00', kind: 'UNAVAILABLE' })
      .expect(200);
    expect(bodyOf<Availability[]>(updatedSeries)).toHaveLength(2);
    expect(
      bodyOf<Availability[]>(updatedSeries).every(
        (a) => a.weekday === 'WEDNESDAY' && a.startTime === '14:00',
      ),
    ).toBe(true);

    // Suppression d'une seule semaine (exception ponctuelle)
    const firstRowId = availabilities[0]!.id;
    await request(server).delete(`/api/room-availabilities/${firstRowId}`).expect(204);
    const afterOneDeleted = await request(server)
      .get(`/api/rooms/${room.id}/availabilities?yearId=${year.id}`)
      .expect(200);
    expect(bodyOf<Availability[]>(afterOneDeleted)).toHaveLength(1);

    // Suppression de la série restante
    await request(server).delete(`/api/room-availabilities/series/${seriesId}`).expect(204);
    const afterSeriesDeleted = await request(server)
      .get(`/api/rooms/${room.id}/availabilities?yearId=${year.id}`)
      .expect(200);
    expect(bodyOf<Availability[]>(afterSeriesDeleted)).toHaveLength(0);
  });

  it('refuse de modifier une série de salle vers un conflit', async () => {
    const server = asAdmin.getHttpServer();
    const room = (
      await request(server)
        .post('/api/rooms')
        .send({ name: `C${tag}`, seatCapacity: 30, computerCapacity: 15, examCapacity: 30 })
        .expect(201)
    ).body as Room;
    created.roomIds.push(room.id);
    const year = (
      await request(server)
        .post('/api/years')
        .send({ name: `room-conflict-year-${tag}`, periodicity: 'SEMESTER', weekCount: 2 })
        .expect(201)
    ).body as Year;
    created.yearIds.push(year.id);

    const mondayRes = await request(server)
      .post(`/api/rooms/${room.id}/availabilities`)
      .send({
        yearId: year.id,
        weekday: 'MONDAY',
        startTime: '08:00',
        endTime: '12:00',
        kind: 'UNAVAILABLE',
      })
      .expect(201);
    const mondaySeriesId = bodyOf<Availability[]>(mondayRes)[0]!.seriesId;
    await request(server)
      .post(`/api/rooms/${room.id}/availabilities`)
      .send({
        yearId: year.id,
        weekday: 'TUESDAY',
        startTime: '08:00',
        endTime: '12:00',
        kind: 'UNAVAILABLE',
      })
      .expect(201);

    // Déplacer la série du lundi sur le mardi la ferait chevaucher l'autre série.
    const conflict = await request(server)
      .patch(`/api/room-availabilities/series/${mondaySeriesId}`)
      .send({ weekday: 'TUESDAY', startTime: '10:00', endTime: '14:00', kind: 'UNAVAILABLE' })
      .expect(409);
    expect(bodyOf<ApiError>(conflict).message).toContain('Conflit de plage horaire');

    // Sans conflit, la modification passe, et la série ne se compare pas à elle-même.
    await request(server)
      .patch(`/api/room-availabilities/series/${mondaySeriesId}`)
      .send({ weekday: 'MONDAY', startTime: '09:00', endTime: '11:00', kind: 'UNAVAILABLE' })
      .expect(200);
  });

  it('gère les disponibilités d’un enseignant et rejette les conflits', async () => {
    const server = asAdmin.getHttpServer();
    const year = (
      await request(server)
        .post('/api/years')
        .send({ name: `teacher-year-${tag}`, periodicity: 'SEMESTER', weekCount: 2 })
        .expect(201)
    ).body as Year;
    created.yearIds.push(year.id);

    const user = await prisma.user.findUniqueOrThrow({ where: { username: admin } });
    const teacher = (
      await request(server)
        .post(`/api/years/${year.id}/teachers`)
        .send({ userId: user.id })
        .expect(201)
    ).body as Teacher;

    // Règle récurrente : indisponible le mardi de 08:00 à 18:00
    await request(server)
      .post(`/api/teachers/${teacher.id}/availabilities`)
      .send({
        weekday: 'TUESDAY',
        startTime: '08:00',
        endTime: '18:00',
        kind: 'UNAVAILABLE',
      })
      .expect(201);

    const weeksRes = await request(server).get(`/api/years/${year.id}/weeks`).expect(200);
    const weeks = bodyOf<Week[]>(weeksRes);

    // Une règle exceptionnelle (sur une semaine précise) est autorisée même si elle chevauche une règle récurrente
    await request(server)
      .post(`/api/teachers/${teacher.id}/availabilities`)
      .send({
        weekId: weeks[0]!.id,
        weekday: 'TUESDAY',
        startTime: '08:00',
        endTime: '18:00',
        kind: 'AVAILABLE',
      })
      .expect(201);

    // Conflit direct entre deux règles récurrentes de type opposé : disponible le mardi de 08:00 à 18:00
    const conflict = await request(server)
      .post(`/api/teachers/${teacher.id}/availabilities`)
      .send({
        weekday: 'TUESDAY',
        startTime: '08:00',
        endTime: '18:00',
        kind: 'AVAILABLE',
      })
      .expect(409);
    expect(bodyOf<ApiError>(conflict).message).toContain('Conflit de disponibilité');
    expect(bodyOf<ApiError>(conflict).message).toContain('indisponible');

    // Conflit de chevauchement même type : indisponible le mardi de 10:00 à 12:00
    const overlap = await request(server)
      .post(`/api/teachers/${teacher.id}/availabilities`)
      .send({
        weekday: 'TUESDAY',
        startTime: '10:00',
        endTime: '12:00',
        kind: 'UNAVAILABLE',
      })
      .expect(409);
    expect(bodyOf<ApiError>(overlap).message).toContain('Conflit de plage horaire');

    // Plage valide non en conflit : mercredi de 08:00 à 12:00, flexible
    const wednesdayRes = await request(server)
      .post(`/api/teachers/${teacher.id}/availabilities`)
      .send({
        weekday: 'WEDNESDAY',
        startTime: '08:00',
        endTime: '12:00',
        kind: 'AVAILABLE',
        nature: 'FLEXIBLE',
      })
      .expect(201);
    const wednesdaySeriesId = bodyOf<Availability[]>(wednesdayRes)[0]!.seriesId;

    // Modifier la série vers un jour déjà indisponible est refusé, comme à la création.
    const moved = await request(server)
      .patch(`/api/teacher-availabilities/series/${wednesdaySeriesId}`)
      .send({ weekday: 'TUESDAY', startTime: '09:00', endTime: '10:00', kind: 'AVAILABLE' })
      .expect(409);
    expect(bodyOf<ApiError>(moved).message).toContain('Conflit de disponibilité');

    // Sans conflit, la modification passe, et sans `nature` elle ne change pas celle de la série.
    const renamed = await request(server)
      .patch(`/api/teacher-availabilities/series/${wednesdaySeriesId}`)
      .send({ weekday: 'THURSDAY', startTime: '09:00', endTime: '11:00', kind: 'AVAILABLE' })
      .expect(200);
    expect(bodyOf<Availability[]>(renamed)).toHaveLength(2);
    expect(
      bodyOf<Availability[]>(renamed).every(
        (a) => a.weekday === 'THURSDAY' && a.nature === 'FLEXIBLE',
      ),
    ).toBe(true);

    // Suppression d'une semaine, puis de la série.
    await request(server)
      .delete(`/api/teacher-availabilities/${bodyOf<Availability[]>(renamed)[0]!.id}`)
      .expect(204);
    await request(server)
      .delete(`/api/teacher-availabilities/series/${wednesdaySeriesId}`)
      .expect(204);
    const remaining = await request(server)
      .get(`/api/teachers/${teacher.id}/availabilities`)
      .expect(200);
    expect(bodyOf<Availability[]>(remaining).every((a) => a.weekday === 'TUESDAY')).toBe(true);
  });

  it('valide les données reçues avec des messages en français', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post('/api/rooms')
      .send({ name: '' })
      .expect(400);
    expect(bodyOf<ApiError>(res).message).toBe('Données invalides');
    expect(bodyOf<ApiError>(res).details?.length).toBeGreaterThan(0);
  });

  it('répond 404 sur une salle inexistante et 400 sur un identifiant invalide', async () => {
    await request(asAdmin.getHttpServer()).get('/api/rooms/999999').expect(404);
    await request(asAdmin.getHttpServer()).get('/api/rooms/abc').expect(400);
  });
});

describe('Année, promotions, groupes, enseignements', () => {
  it('liste les années par date de rentrée, celles sans date à la fin', async () => {
    const server = asAdmin.getHttpServer();
    // Créées dans le désordre, avec des noms dont l'ordre alphabétique ne suit pas les dates.
    const years = [
      { name: `tri-${tag} B`, startDate: '2026-08-31' },
      { name: `tri-${tag} A` },
      { name: `tri-${tag} D`, startDate: '2024-09-02' },
      { name: `tri-${tag} C`, startDate: '2025-09-01' },
    ];
    for (const input of years) {
      const year = (
        await request(server)
          .post('/api/years')
          .send({ ...input, periodicity: 'SEMESTER' })
          .expect(201)
      ).body as Year;
      created.yearIds.push(year.id);
    }

    const names = years.map((year) => year.name);
    const listed = bodyOf<Year[]>(await request(server).get('/api/years').expect(200))
      .map((year) => year.name)
      .filter((name) => names.includes(name));
    expect(listed).toEqual([`tri-${tag} D`, `tri-${tag} C`, `tri-${tag} B`, `tri-${tag} A`]);
  });

  it('crée une année avec ses périodes et ses semaines, puis tout son arbre', async () => {
    const server = asAdmin.getHttpServer();
    const year = (
      await request(server)
        .post('/api/years')
        .send({ name: `annee-${tag}`, periodicity: 'SEMESTER', weekCount: 2 })
        .expect(201)
    ).body as Year;
    created.yearIds.push(year.id);
    expect(year.periods.map((p) => p.number)).toEqual([1, 2, 3, 4, 5, 6]);

    const weeks = await request(server).get(`/api/years/${year.id}/weeks`).expect(200);
    expect(bodyOf<Week[]>(weeks).map((w) => w.name)).toEqual(['S1', 'S2']);

    const promotion = (
      await request(server)
        .post(`/api/years/${year.id}/promotions`)
        .send({ name: 'BUT1', periodIds: [year.periods[0]!.id, year.periods[1]!.id] })
        .expect(201)
    ).body as Promotion;
    const group = await request(server)
      .post(`/api/promotions/${promotion.id}/groups`)
      .send({ name: 'G1' })
      .expect(201);
    const subgroupRes = await request(server)
      .post(`/api/groups/${bodyOf<Group>(group).id}/subgroups`)
      .send({ name: 'G1A', studentsCount: 14 })
      .expect(201);
    const subgroup = bodyOf<{ id: number }>(subgroupRes);
    await request(server)
      .post(`/api/promotions/${promotion.id}/groups`)
      .send({ name: 'G1' })
      .expect(409);

    // Archivage d'un sous-groupe inutilisé puis désarchivage
    await request(server)
      .patch(`/api/subgroups/${subgroup.id}`)
      .send({ archived: true })
      .expect(200);
    const treeWithoutArchived = await request(server)
      .get(`/api/years/${year.id}/promotions`)
      .expect(200);
    expect(bodyOf<Promotion[]>(treeWithoutArchived)[0]!.groups[0]!.subgroups).toEqual([]);
    const treeWithArchived = await request(server)
      .get(`/api/years/${year.id}/promotions?includeArchived=true`)
      .expect(200);
    expect(bodyOf<Promotion[]>(treeWithArchived)[0]!.groups[0]!.subgroups).toHaveLength(1);
    await request(server)
      .patch(`/api/subgroups/${subgroup.id}`)
      .send({ archived: false })
      .expect(200);

    // Archivage d'un groupe inutilisé puis désarchivage
    const groupId = bodyOf<Group>(group).id;
    await request(server).patch(`/api/groups/${groupId}`).send({ archived: true }).expect(200);
    const afterGroupArchived = await request(server)
      .get(`/api/years/${year.id}/promotions`)
      .expect(200);
    expect(bodyOf<Promotion[]>(afterGroupArchived)[0]!.groups).toEqual([]);
    await request(server).patch(`/api/groups/${groupId}`).send({ archived: false }).expect(200);

    // Archivage refusé (409) si un créneau utilise le sous-groupe ou le groupe
    const weeksRes = await request(server).get(`/api/years/${year.id}/weeks`).expect(200);
    const firstWeekId = bodyOf<Week[]>(weeksRes)[0]!.id;
    const teachingForSlot = await prisma.teaching.create({
      data: {
        yearId: year.id,
        periodId: year.periods[0]!.id,
        apogeeCode: `A-${tag.slice(0, 6)}`,
        title: 'Test archivage',
        cmHoursInitial: 0,
        tdHoursInitial: 0,
        tpHoursInitial: 2,
      },
    });
    const usedSlot = await prisma.slot.create({
      data: {
        weekId: firstWeekId,
        teachingId: teachingForSlot.id,
        courseType: 'TP',
        durationMinutes: 60,
        subgroupId: subgroup.id,
      },
    });
    await request(server)
      .patch(`/api/subgroups/${subgroup.id}`)
      .send({ archived: true })
      .expect(409);
    await request(server).patch(`/api/groups/${groupId}`).send({ archived: true }).expect(409);
    await prisma.slot.delete({ where: { id: usedSlot.id } });
    await prisma.teaching.delete({ where: { id: teachingForSlot.id } });

    const tree = await request(server).get(`/api/years/${year.id}/promotions`).expect(200);
    expect(tree.body).toEqual([
      expect.objectContaining({
        name: 'BUT1',
        periodIds: [year.periods[0]!.id, year.periods[1]!.id],
        groups: [
          expect.objectContaining({
            name: 'G1',
            subgroups: [expect.objectContaining({ name: 'G1A', studentsCount: 14 })],
          }),
        ],
      }),
    ]);

    const teaching = (
      await request(server)
        .post(`/api/years/${year.id}/teachings`)
        .send({
          apogeeCode: `T${tag}`,
          title: 'Enseignement de test',
          periodId: year.periods[0]!.id,
          cm: { initial: 10.5 },
          td: { initial: 20, continued: 15 },
          tp: { initial: 0 },
        })
        .expect(201)
    ).body as Teaching;
    expect(teaching.cm).toEqual({ initial: 10.5, continued: null });
    expect(teaching.td).toEqual({ initial: 20, continued: 15 });
    expect(teaching.cmRequiresComputers).toBe(false);
    expect(teaching.tdRequiresComputers).toBe(false);
    expect(teaching.tpRequiresComputers).toBe(true);
    // Par défaut, un enseignement ne peut pas avoir lieu sans enseignant
    expect(teaching.allowsAutonomy).toBe(false);

    // Test avec valeurs explicitement null / non renseignées pour s'assurer du fallback automatique
    const teachingWithNulls = (
      await request(server)
        .post(`/api/years/${year.id}/teachings`)
        .send({
          apogeeCode: `TN${tag}`,
          title: 'Enseignement avec champs non renseignés',
          cm: { initial: 5 },
          td: { initial: 5 },
          tp: { initial: 5 },
          cmRequiresComputers: null,
          tdRequiresComputers: null,
          tpRequiresComputers: null,
        })
        .expect(201)
    ).body as Teaching;
    expect(teachingWithNulls.cmRequiresComputers).toBe(false);
    expect(teachingWithNulls.tdRequiresComputers).toBe(false);
    expect(teachingWithNulls.tpRequiresComputers).toBe(true);

    const patched = await request(server)
      .patch(`/api/teachings/${teaching.id}`)
      .send({ tp: { initial: 12 }, tpRequiresComputers: false, tdRequiresComputers: true })
      .expect(200);
    expect(bodyOf<Teaching>(patched).tp).toEqual({ initial: 12, continued: null });
    expect(bodyOf<Teaching>(patched).cm).toEqual({ initial: 10.5, continued: null });
    expect(bodyOf<Teaching>(patched).tpRequiresComputers).toBe(false);
    expect(bodyOf<Teaching>(patched).tdRequiresComputers).toBe(true);
    expect(bodyOf<Teaching>(patched).cmRequiresComputers).toBe(false);

    const autonomous = await request(server)
      .patch(`/api/teachings/${teaching.id}`)
      .send({ allowsAutonomy: true })
      .expect(200);
    expect(bodyOf<Teaching>(autonomous).allowsAutonomy).toBe(true);
    // Les autres réglages ne bougent pas
    expect(bodyOf<Teaching>(autonomous).tdRequiresComputers).toBe(true);

    const adminUser = await prisma.user.findUniqueOrThrow({ where: { username: admin } });
    const teacherRes = await request(server)
      .post(`/api/years/${year.id}/teachers`)
      .send({ userId: adminUser.id })
      .expect(201);
    const teacher = bodyOf<{ id: number; userId: number }>(teacherRes);

    const foundTeacher = await request(server)
      .get(`/api/years/${year.id}/teachers/user/${adminUser.id}`)
      .expect(200);
    expect(bodyOf<{ id: number }>(foundTeacher).id).toBe(teacher.id);

    const updatedTeachings = await request(server)
      .put(`/api/teachers/${teacher.id}/teachings`)
      .send({
        assignments: [
          { teachingId: teaching.id, courseType: 'CM', hours: 10.5 },
          { teachingId: teaching.id, courseType: 'TD', hours: null },
        ],
      })
      .expect(200);
    expect(updatedTeachings.body).toHaveLength(2);
    expect(updatedTeachings.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ teachingId: teaching.id, courseType: 'CM', hours: 10.5 }),
        expect.objectContaining({ teachingId: teaching.id, courseType: 'TD', hours: null }),
      ]),
    );

    const getTeachings = await request(server)
      .get(`/api/teachers/${teacher.id}/teachings`)
      .expect(200);
    expect(getTeachings.body).toHaveLength(2);

    const teachingTeachers = await request(server)
      .get(`/api/teachings/${teaching.id}/teachers`)
      .expect(200);
    const assignedTeachers =
      bodyOf<Array<{ teacherId: number; courseType: string; teacher?: { userId: number } }>>(
        teachingTeachers,
      );
    expect(assignedTeachers).toHaveLength(2);
    expect(
      assignedTeachers.some(
        (t) =>
          t.teacherId === teacher.id && t.courseType === 'CM' && t.teacher?.userId === adminUser.id,
      ),
    ).toBe(true);

    // Enseignant : création d'une règle récurrente (matérialisée par semaine avec seriesId)
    const teacherAvails = await request(server)
      .post(`/api/teachers/${teacher.id}/availabilities`)
      .send({
        weekday: 'THURSDAY',
        startTime: '09:00',
        endTime: '12:00',
        kind: 'UNAVAILABLE',
        recurrent: true,
      })
      .expect(201);
    const teacherAvailList = bodyOf<Availability[]>(teacherAvails);
    expect(teacherAvailList).toHaveLength(2);
    expect(teacherAvailList.every((a) => a.recurrent === true)).toBe(true);
    const teacherSeriesId = teacherAvailList[0]!.seriesId;
    expect(teacherSeriesId).toBeDefined();
    expect(teacherAvailList.every((a) => a.seriesId === teacherSeriesId)).toBe(true);

    // Modification de la série enseignant
    const updatedTeacherSeries = await request(server)
      .patch(`/api/teacher-availabilities/series/${teacherSeriesId}`)
      .send({ weekday: 'FRIDAY', startTime: '10:00', endTime: '12:00', kind: 'UNAVAILABLE' })
      .expect(200);
    expect(bodyOf<Availability[]>(updatedTeacherSeries)).toHaveLength(2);
    expect(
      bodyOf<Availability[]>(updatedTeacherSeries).every(
        (a) => a.weekday === 'FRIDAY' && a.startTime === '10:00',
      ),
    ).toBe(true);

    // Suppression d'une seule semaine d'enseignant (exception ponctuelle)
    await request(server)
      .delete(`/api/teacher-availabilities/${teacherAvailList[0]!.id}`)
      .expect(204);

    // Suppression de la série restante
    await request(server)
      .delete(`/api/teacher-availabilities/series/${teacherSeriesId}`)
      .expect(204);
  });
});

describe('Duplication d’une année', () => {
  it('copie la structure, remappe les identifiants et refuse un nom déjà pris', async () => {
    const server = asAdmin.getHttpServer();
    const source = (
      await request(server)
        .post('/api/years')
        .send({ name: `source-${tag}`, periodicity: 'SEMESTER', weekCount: 2 })
        .expect(201)
    ).body as Year;
    created.yearIds.push(source.id);

    const promotion = (
      await request(server)
        .post(`/api/years/${source.id}/promotions`)
        .send({ name: 'BUT1', periodIds: [source.periods[0]!.id] })
        .expect(201)
    ).body as Promotion;
    const group = (
      await request(server)
        .post(`/api/promotions/${promotion.id}/groups`)
        .send({ name: 'G1' })
        .expect(201)
    ).body as Group;
    await request(server)
      .post(`/api/groups/${group.id}/subgroups`)
      .send({ name: 'G1A', studentsCount: 14 })
      .expect(201);
    const teaching = (
      await request(server)
        .post(`/api/years/${source.id}/teachings`)
        .send({
          apogeeCode: `C${tag}`,
          title: 'Enseignement à copier',
          periodId: source.periods[0]!.id,
          cm: { initial: 10 },
          td: { initial: 20 },
          tp: { initial: 0 },
          allowsAutonomy: true,
        })
        .expect(201)
    ).body as Teaching;

    const category = await prisma.teacherCategory.create({
      data: {
        name: `categorie-${tag}`,
        weeklyMaxHours: 20,
        dailyMaxHours: 8,
        maxConsecutiveCourses: 3,
      },
    });
    created.categoryIds.push(category.id);
    const { id: userId } = await prisma.user.findUniqueOrThrow({ where: { username: admin } });
    await request(server)
      .post(`/api/years/${source.id}/teachers`)
      .send({ userId, categoryId: category.id })
      .expect(201);

    const sourceWeeks = bodyOf<Week[]>(
      await request(server).get(`/api/years/${source.id}/weeks`).expect(200),
    );
    await request(server)
      .post('/api/slots')
      .send({
        weekId: sourceWeeks[0]!.id,
        teachingId: teaching.id,
        courseType: 'TD',
        durationMinutes: 90,
        groupId: group.id,
        isAutonomous: true,
      })
      .expect(201);

    const copy = (
      await request(server)
        .post(`/api/years/${source.id}/clone`)
        .send({ name: `copie-${tag}` })
        .expect(201)
    ).body as Year;
    created.yearIds.push(copy.id);
    expect(copy).toMatchObject({ name: `copie-${tag}`, periodicity: 'SEMESTER' });
    expect(copy.id).not.toBe(source.id);
    expect(copy.periods.map((p) => p.number)).toEqual([1, 2, 3, 4, 5, 6]);

    const weeks = await request(server).get(`/api/years/${copy.id}/weeks`).expect(200);
    expect(bodyOf<Week[]>(weeks).map((w) => w.name)).toEqual(['S1', 'S2']);

    const tree = await request(server).get(`/api/years/${copy.id}/promotions`).expect(200);
    expect(tree.body).toEqual([
      expect.objectContaining({
        name: 'BUT1',
        periodIds: [copy.periods[0]!.id],
        groups: [
          expect.objectContaining({
            name: 'G1',
            subgroups: [expect.objectContaining({ name: 'G1A', studentsCount: 14 })],
          }),
        ],
      }),
    ]);

    const teachings = await request(server).get(`/api/years/${copy.id}/teachings`).expect(200);
    expect(teachings.body).toEqual([
      expect.objectContaining({
        apogeeCode: `C${tag}`,
        periodId: copy.periods[0]!.id,
        allowsAutonomy: true,
      }),
    ]);

    const teachers = bodyOf<Teacher[]>(
      await request(server).get(`/api/years/${copy.id}/teachers`).expect(200),
    );
    expect(teachers.map((t) => [t.userId, t.category?.id])).toEqual([[userId, category.id]]);

    const copiedWeeks = bodyOf<Week[]>(weeks);
    const slots = bodyOf<Slot[]>(
      await request(server).get(`/api/weeks/${copiedWeeks[0]!.id}/slots`).expect(200),
    );
    expect(slots).toEqual([
      expect.objectContaining({ courseType: 'TD', durationMinutes: 90, isAutonomous: true }),
    ]);

    await request(server)
      .post(`/api/years/${source.id}/clone`)
      .send({ name: `copie-${tag}` })
      .expect(409);
    await request(server)
      .post('/api/years/999999/clone')
      .send({ name: `x-${tag}` })
      .expect(404);
    await request(server).post(`/api/years/${source.id}/clone`).send({}).expect(400);
    await request(asViewer.getHttpServer())
      .post(`/api/years/${source.id}/clone`)
      .send({ name: `v-${tag}` })
      .expect(403);
  });
});
