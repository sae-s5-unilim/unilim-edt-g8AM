import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type {
  AvailabilityConflicts,
  AvailableTeacher,
  Slot,
  TeachingPlanning,
} from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Calendrier prévisionnel : saisie des créneaux et prévisionnel d'un enseignement.
 *
 * Le type de cours impose son public (CM → promotion, TD → groupe, TP → sous-groupe), règle
 * reprise de l'ancienne application.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `cal-admin-${tag}`;
const viewer = `cal-viewer-${tag}`;
const teacherUser = `cal-prof-${tag}`;

let asAdmin: INestApplication<App>;
let asViewer: INestApplication<App>;

/**
 * Les identifiants valent 0 tant que les données du test n'existent pas : si la préparation
 * échoue, le nettoyage ne correspond à aucune ligne. Laissés indéfinis, Prisma les ignorerait
 * dans un `where` et la suppression porterait sur toute la table.
 */
let yearId = 0;
let weekId = 0;
let otherWeekId = 0;
let promotionId = 0;
let groupId = 0;
let subgroupId = 0;
let teachingId = 0;
let teacherId = 0;
let roomId = 0;

beforeAll(async () => {
  for (const [username, role, acronym] of [
    [admin, 'ADMIN', 'C1'],
    [viewer, 'VIEWER', 'C2'],
    [teacherUser, 'VIEWER', 'C3'],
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
      name: `Calendrier ${tag}`,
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
          title: 'Test calendrier',
          apogeeCode: `C${tag.slice(0, 8)}`,
          cmHoursInitial: 10,
          tdHoursInitial: 8,
          tpHoursInitial: 6,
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

  const group = await prisma.group.create({
    data: { promotionId, name: 'A', subgroups: { create: { name: 'A1', studentsCount: 10 } } },
    include: { subgroups: true },
  });
  groupId = group.id;
  subgroupId = group.subgroups[0]!.id;

  const user = await prisma.user.findUniqueOrThrow({ where: { username: teacherUser } });
  const teacher = await prisma.teacher.create({
    data: { userId: user.id, yearId, teachings: { create: { teachingId, courseType: 'CM' } } },
  });
  teacherId = teacher.id;

  const room = await prisma.room.create({
    data: { name: `Salle cal ${tag}`, seatCapacity: 20, computerCapacity: 0, examCapacity: 10 },
  });
  roomId = room.id;
  await prisma.teachingRoom.create({ data: { teachingId, roomId, courseType: 'CM' } });

  asAdmin = await createTestApp(admin);
  asViewer = await createTestApp(viewer);
});

afterAll(async () => {
  // Les créneaux partent avant l'année : un enseignant encore rattaché à un créneau ne peut
  // pas être supprimé (slot_teachers), et il disparaîtrait avec l'année.
  await prisma.slot.deleteMany({ where: { week: { yearId } } });
  await prisma.year.deleteMany({ where: { id: yearId } });
  await prisma.room.deleteMany({ where: { id: roomId } });
  await prisma.user.deleteMany({ where: { username: { in: [admin, viewer, teacherUser] } } });
  await asAdmin.close();
  await asViewer.close();
  await prisma.$disconnect();
});

const createSlot = async (body: Record<string, unknown>, status = 201): Promise<Slot> =>
  bodyOf<Slot>(await request(asAdmin.getHttpServer()).post('/api/slots').send(body).expect(status));

describe('Saisir un créneau prévisionnel', () => {
  it('refuse un utilisateur sans droits', async () => {
    await request(asViewer.getHttpServer())
      .post('/api/slots')
      .send({ weekId, teachingId, courseType: 'CM', durationMinutes: 120, promotionId })
      .expect(403);
  });

  it('crée un CM pour une promotion, avec ses enseignants et ses salles possibles', async () => {
    const slot = await createSlot({
      weekId,
      teachingId,
      courseType: 'CM',
      durationMinutes: 120,
      promotionId,
      teacherIds: [teacherId],
    });

    expect(slot.courseType).toBe('CM');
    expect(slot.promotionId).toBe(promotionId);
    expect(slot.groupId).toBeNull();
    expect(slot.teachers.map((teacher) => teacher.id)).toEqual([teacherId]);
    // Les salles déclarées pour cet enseignement et ce type de cours.
    expect(slot.possibleRoomIds).toEqual([roomId]);
    // Le créneau existe, aucun cours n'est encore placé.
    expect(slot.timetableEntryId).toBeNull();
  });

  it('impose le public correspondant au type de cours', async () => {
    // CM sans promotion.
    await createSlot({ weekId, teachingId, courseType: 'CM', durationMinutes: 120, groupId }, 400);
    // TD sur une promotion.
    await createSlot(
      { weekId, teachingId, courseType: 'TD', durationMinutes: 90, promotionId },
      400,
    );
    // TP sur un groupe.
    await createSlot({ weekId, teachingId, courseType: 'TP', durationMinutes: 90, groupId }, 400);
  });

  it('refuse deux publics à la fois', async () => {
    await createSlot(
      { weekId, teachingId, courseType: 'TD', durationMinutes: 90, promotionId, groupId },
      400,
    );
  });

  it('autorise un cours en autonomie', async () => {
    const slot = await createSlot({
      weekId,
      teachingId,
      courseType: 'CM',
      durationMinutes: 60,
      promotionId,
      isAutonomous: true,
    });
    expect(slot.isAutonomous).toBe(true);
    expect(slot.isEvaluation).toBe(false);
  });

  it('refuse un créneau à la fois évaluation et en autonomie', async () => {
    await createSlot(
      {
        weekId,
        teachingId,
        courseType: 'CM',
        durationMinutes: 60,
        promotionId,
        isEvaluation: true,
        isAutonomous: true,
      },
      400,
    );
  });

  it('accepte un TD pour un groupe et un TP pour un sous-groupe', async () => {
    const td = await createSlot({
      weekId,
      teachingId,
      courseType: 'TD',
      durationMinutes: 90,
      groupId,
    });
    expect(td.group?.name).toBe('A');

    const tp = await createSlot({
      weekId,
      teachingId,
      courseType: 'TP',
      durationMinutes: 90,
      subgroupId,
    });
    expect(tp.subgroup?.name).toBe('A1');
  });
});

describe('Lire et modifier les créneaux', () => {
  it('liste les créneaux d’une semaine', async () => {
    const res = await request(asViewer.getHttpServer())
      .get(`/api/weeks/${weekId}/slots`)
      .expect(200);
    const slots = bodyOf<Slot[]>(res);
    expect(slots.length).toBeGreaterThanOrEqual(3);
    expect(slots.every((slot) => slot.weekId === weekId)).toBe(true);
  });

  it('renvoie 404 pour une semaine inconnue', async () => {
    await request(asViewer.getHttpServer()).get('/api/weeks/999999999/slots').expect(404);
  });

  it('change la durée et les enseignants', async () => {
    const slot = await createSlot({
      weekId: otherWeekId,
      teachingId,
      courseType: 'CM',
      durationMinutes: 60,
      promotionId,
    });

    const res = await request(asAdmin.getHttpServer())
      .patch(`/api/slots/${slot.id}`)
      .send({ durationMinutes: 180, teacherIds: [teacherId], isEvaluation: true })
      .expect(200);

    const updated = bodyOf<Slot>(res);
    expect(updated.durationMinutes).toBe(180);
    expect(updated.isEvaluation).toBe(true);
    expect(updated.teachers.map((teacher) => teacher.id)).toEqual([teacherId]);
  });

  it('garde le tiers temps d’une évaluation : compris par défaut, ajouté ou saisi à la main', async () => {
    const slot = await createSlot({
      weekId: otherWeekId,
      teachingId,
      courseType: 'CM',
      durationMinutes: 120,
      promotionId,
      isEvaluation: true,
    });
    expect(slot.isExtraTimeIncluded).toBe(true);
    expect(slot.extraTimeMinutes).toBeNull();

    const res = await request(asAdmin.getHttpServer())
      .patch(`/api/slots/${slot.id}`)
      .send({ isExtraTimeIncluded: false, extraTimeMinutes: 30 })
      .expect(200);
    const updated = bodyOf<Slot>(res);
    expect(updated.isExtraTimeIncluded).toBe(false);
    expect(updated.extraTimeMinutes).toBe(30);

    // Le prévisionnel de l'enseignement porte les mêmes champs pour la carte.
    const planning = bodyOf<TeachingPlanning>(
      await request(asViewer.getHttpServer())
        .get(`/api/teachings/${teachingId}/planning`)
        .expect(200),
    );
    const content = planning.weeks
      .flatMap((week) => week.groups)
      .flatMap((audience) => audience.contents)
      .find((item) => item.id === slot.id);
    expect(content).toMatchObject({ isExtraTimeIncluded: false, extraTimeMinutes: 30 });
  });

  it('refuse un tiers temps qui ne tient pas dans l’évaluation, y compris après un changement de durée', async () => {
    await createSlot(
      {
        weekId: otherWeekId,
        teachingId,
        courseType: 'CM',
        durationMinutes: 60,
        promotionId,
        isEvaluation: true,
        isExtraTimeIncluded: true,
        extraTimeMinutes: 60,
      },
      400,
    );

    const slot = await createSlot({
      weekId: otherWeekId,
      teachingId,
      courseType: 'CM',
      durationMinutes: 120,
      promotionId,
      isEvaluation: true,
      extraTimeMinutes: 45,
    });
    await request(asAdmin.getHttpServer())
      .patch(`/api/slots/${slot.id}`)
      .send({ durationMinutes: 30 })
      .expect(400);
  });

  it('supprime un créneau', async () => {
    const slot = await createSlot({
      weekId: otherWeekId,
      teachingId,
      courseType: 'CM',
      durationMinutes: 60,
      promotionId,
    });
    await request(asAdmin.getHttpServer()).delete(`/api/slots/${slot.id}`).expect(204);
    await request(asViewer.getHttpServer()).get(`/api/slots/${slot.id}`).expect(404);
  });
});

describe('Prévisionnel d’un enseignement', () => {
  it('rend chaque semaine avec ses publics et leurs créneaux', async () => {
    const res = await request(asViewer.getHttpServer())
      .get(`/api/teachings/${teachingId}/planning`)
      .expect(200);
    const planning = bodyOf<TeachingPlanning>(res);

    // Toutes les semaines de l'année apparaissent, même celles sans créneau.
    expect(planning.weeks).toHaveLength(2);
    expect(planning.weeks[0]!.week).toBe(1);
    expect(planning.year.id).toBe(yearId);

    // La promotion porte ses CM, son groupe ses TD, son sous-groupe ses TP.
    const promotion = planning.weeks[0]!.groups[0]!;
    expect(promotion.contents.some((content) => content.type === 'CM')).toBe(true);
    const group = promotion.groups![0]!;
    expect(group.contents.some((content) => content.type === 'TD')).toBe(true);
    expect(group.groups![0]!.contents.some((content) => content.type === 'TP')).toBe(true);
    // Les durées sont comptées en heures dans le calendrier.
    expect(promotion.contents[0]!.hours).toBe(2);
  });

  it('annonce les salles possibles, que le prévisionnel ne réserve pas (#126)', async () => {
    const res = await request(asViewer.getHttpServer())
      .get(`/api/teachings/${teachingId}/planning`)
      .expect(200);
    const planning = bodyOf<TeachingPlanning>(res);

    const cm = planning.weeks[0]!.groups[0]!.contents.find((content) => content.type === 'CM')!;
    // La salle vient de l'enseignement et du type de cours, jamais d'un choix sur le créneau.
    expect(cm.possibleRoomIds).toEqual([roomId]);
  });
});

describe('Enseignants d’une semaine', () => {
  it('indique les heures déjà saisies et la disponibilité', async () => {
    const res = await request(asViewer.getHttpServer())
      .get(`/api/weeks/${weekId}/available-teachers?teachingId=${teachingId}`)
      .expect(200);
    const teachers = bodyOf<AvailableTeacher[]>(res);

    const found = teachers.find((teacher) => teacher.id === teacherId);
    expect(found).toBeDefined();
    // 2 h sur le CM de la semaine 1.
    expect(found!.plannedHours).toBeGreaterThan(0);
    // Aucune règle saisie : l'enseignant est considéré disponible.
    expect(found!.available).toBe(true);
  });
});

describe('Conflits d’enseignants et de salles sur un horaire', () => {
  let entryId = 0;

  const check = async (body: Record<string, unknown>, status = 200) =>
    bodyOf<AvailabilityConflicts>(
      await request(asAdmin.getHttpServer())
        .post('/api/slots/check-availability')
        .send({ weekId, weekday: 'MONDAY', teacherIds: [teacherId], roomIds: [roomId], ...body })
        .expect(status),
    );

  beforeAll(async () => {
    // Un cours déjà posé le lundi de 08:00 à 10:00, avec l'enseignant et la salle du jeu d'essai.
    const entry = await prisma.timetableEntry.create({
      data: {
        weekId,
        promotionId,
        teachingId,
        courseType: 'CM',
        weekday: 'MONDAY',
        startTime: new Date('1970-01-01T08:00:00Z'),
        durationMinutes: 120,
        rooms: { create: { roomId } },
        teachers: { create: { teacherId } },
      },
    });
    entryId = entry.id;
  });

  afterAll(async () => {
    await prisma.timetableEntry.deleteMany({ where: { id: entryId } });
  });

  it('nomme l’enseignant et la salle choisis quand ils sont déjà pris', async () => {
    const found = await check({ startTime: '09:00', endTime: '11:00' });
    expect(found.busyTeachers).toEqual([`${tag} Test`]);
    expect(found.busyRooms).toEqual([`Salle cal ${tag}`]);
    expect(found.allBusyTeacherIds).toContain(teacherId);
    expect(found.allBusyRoomIds).toContain(roomId);
  });

  it('ne signale rien quand le créneau commence à la fin du cours existant', async () => {
    const found = await check({ startTime: '10:00', endTime: '11:00' });
    expect(found.busyTeachers).toEqual([]);
    expect(found.busyRooms).toEqual([]);
    expect(found.allBusyTeacherIds).toEqual([]);
    expect(found.allBusyRoomIds).toEqual([]);
  });

  it('ne signale rien un autre jour', async () => {
    const found = await check({ weekday: 'TUESDAY', startTime: '09:00', endTime: '11:00' });
    expect(found.allBusyTeacherIds).toEqual([]);
  });

  it('signale les occupés même sans choix, pour griser les listes', async () => {
    const found = await check({
      startTime: '09:00',
      endTime: '11:00',
      teacherIds: [],
      roomIds: [],
    });
    // Rien à nommer puisque rien n'est choisi, mais la liste des occupés reste complète.
    expect(found.busyTeachers).toEqual([]);
    expect(found.busyRooms).toEqual([]);
    expect(found.allBusyTeacherIds).toEqual([teacherId]);
    expect(found.allBusyRoomIds).toEqual([roomId]);
  });

  it('ignore le cours en cours de modification', async () => {
    const found = await check({
      startTime: '09:00',
      endTime: '11:00',
      excludeTimetableEntryId: entryId,
    });
    expect(found.busyTeachers).toEqual([]);
    expect(found.allBusyTeacherIds).toEqual([]);
  });

  it('refuse une fin avant le début, et un utilisateur sans droits', async () => {
    await check({ startTime: '11:00', endTime: '09:00' }, 400);
    await request(asViewer.getHttpServer())
      .post('/api/slots/check-availability')
      .send({ weekId, weekday: 'MONDAY', startTime: '09:00', endTime: '11:00' })
      .expect(403);
  });
});
