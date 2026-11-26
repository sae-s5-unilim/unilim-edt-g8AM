import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type {
  Availability,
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
    // La salle est prise par la promotion du cours en place (un CM) : on dit à qui
    expect(found.roomStatuses).toEqual([{ roomId, kind: 'OCCUPIED', detail: `BUT1 ${tag}` }]);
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

/**
 * Capacité horaire d'une semaine : un sous-groupe ne peut pas avoir plus de 57 h 30 de cours
 * prévus (horaires par défaut, 1 h de pause déjeuner), en comptant ceux de son groupe et de sa
 * promotion. Une année à part, pour que ses semaines ne changent pas les tests précédents.
 */
describe('Capacité horaire d’une semaine', () => {
  const CAPACITY = 3450;
  let capYearId = 0;
  let capPromotionId = 0;
  let capTeachingId = 0;
  let capSubgroupId = 0;
  const weekIds = new Map<number, number>();

  beforeAll(async () => {
    const year = await prisma.year.create({
      data: {
        name: `Capacité ${tag}`,
        periodicity: 'SEMESTER',
        weeks: { create: [1, 2, 3, 4, 5].map((number) => ({ name: `S0${number}`, number })) },
        promotions: { create: { name: `BUT2 ${tag}` } },
        teachings: {
          create: {
            title: 'R2.01 Capacité',
            apogeeCode: `K${tag.slice(0, 8)}`,
            cmHoursInitial: 100,
            tdHoursInitial: 100,
            tpHoursInitial: 100,
          },
        },
      },
      include: { weeks: true, promotions: true, teachings: true },
    });
    capYearId = year.id;
    capPromotionId = year.promotions[0]!.id;
    capTeachingId = year.teachings[0]!.id;
    for (const week of year.weeks) {
      weekIds.set(week.number, week.id);
    }
    const group = await prisma.group.create({
      data: {
        promotionId: capPromotionId,
        name: 'G1',
        subgroups: { create: [{ name: 'G1A' }, { name: 'G1B' }] },
      },
      include: { subgroups: { orderBy: { name: 'asc' } } },
    });
    capSubgroupId = group.subgroups[0]!.id;
  });

  afterAll(async () => {
    await prisma.slot.deleteMany({ where: { week: { yearId: capYearId } } });
    await prisma.year.deleteMany({ where: { id: capYearId } });
  });

  const tp = (week: number, durationMinutes: number, extra: Record<string, unknown> = {}) => ({
    weekId: weekIds.get(week),
    teachingId: capTeachingId,
    courseType: 'TP',
    durationMinutes,
    subgroupId: capSubgroupId,
    ...extra,
  });

  const messageOf = (res: { body: unknown }): string => bodyOf<{ message: string }>(res).message;

  it('accepte une semaine pile au plafond, et refuse le créneau de trop', async () => {
    await createSlot(tp(1, CAPACITY));

    const res = await request(asAdmin.getHttpServer())
      .post('/api/slots')
      .send(tp(1, 60))
      .expect(400);
    expect(messageOf(res)).toContain('sous-groupe G1A');
    expect(messageOf(res)).toContain('58 h 30');
    expect(messageOf(res)).toContain('57 h 30');
    expect(await prisma.slot.count({ where: { weekId: weekIds.get(1) } })).toBe(1);
  });

  it('refuse d’allonger un créneau au-delà du plafond', async () => {
    const slot = await createSlot(tp(2, CAPACITY - 60));

    const res = await request(asAdmin.getHttpServer())
      .patch(`/api/slots/${slot.id}`)
      .send({ durationMinutes: CAPACITY + 30 })
      .expect(400);
    expect(messageOf(res)).toContain('58 h');
    // Pile au plafond, la modification passe
    await request(asAdmin.getHttpServer())
      .patch(`/api/slots/${slot.id}`)
      .send({ durationMinutes: CAPACITY })
      .expect(200);
  });

  it('compte un CM de la promotion pour chacun de ses sous-groupes', async () => {
    await createSlot(tp(3, 3000));

    const cm = {
      weekId: weekIds.get(3),
      teachingId: capTeachingId,
      courseType: 'CM',
      promotionId: capPromotionId,
    };
    // 50 h de TP pour G1A + 8 h de CM : 58 h
    const res = await request(asAdmin.getHttpServer())
      .post('/api/slots')
      .send({ ...cm, durationMinutes: 480 })
      .expect(400);
    expect(messageOf(res)).toContain('sous-groupe G1A');
    // 7 h 30 de CM : 57 h 30, pile au plafond
    await createSlot({ ...cm, durationMinutes: 450 });
  });

  it('ne compte pas un créneau neutralisé', async () => {
    await createSlot(tp(4, CAPACITY));
    const neutralized = await createSlot(tp(4, 120, { isNeutralized: true }));

    // Le remettre en cours ordinaire ferait dépasser la semaine
    await request(asAdmin.getHttpServer())
      .patch(`/api/slots/${neutralized.id}`)
      .send({ isNeutralized: false })
      .expect(400);
  });

  describe('import CSV', () => {
    const header = 'nom;prenom;statut;annee;semaine;matiere;hcours;htd;htp;groupe';
    const importer = (rows: string[]) =>
      request(asAdmin.getHttpServer())
        .post(`/api/years/${capYearId}/slots/csv`)
        .attach('file', Buffer.from([header, ...rows].join('\n'), 'utf-8'), 'previsionnel.csv');

    interface ImportBody {
      importedCount: number;
      skippedSlots: { weekName: string; teachingCode: string; reason: string; audience: string }[];
    }

    it('écrit les créneaux qui tiennent et liste les autres', async () => {
      await createSlot(tp(5, 60));

      // 50 h de TP puis 8 h de TP pour le même sous-groupe : le second dépasse 57 h 30
      const res = await importer([
        `Dupont;Jean;;1;5;R2.01 Capacité;0;0;50;11`,
        `Dupont;Jean;;1;5;R2.01 Capacité;0;0;8;11`,
      ]).expect(201);
      const body = bodyOf<ImportBody>(res);
      expect(body.importedCount).toBe(1);
      expect(body.skippedSlots).toHaveLength(1);
      expect(body.skippedSlots[0]).toMatchObject({ weekName: 'S05', audience: 'G1A' });
      expect(body.skippedSlots[0]?.reason).toContain('58 h');
      expect(body.skippedSlots[0]?.reason).toContain('57 h 30');
      // L'ancien créneau de la semaine est remplacé par le premier du fichier
      const slots = await prisma.slot.findMany({ where: { weekId: weekIds.get(5) } });
      expect(slots.map((slot) => slot.durationMinutes)).toEqual([3000]);
    });

    it('accepte un import pile au plafond, sans créneau écarté', async () => {
      const res = await importer([`Dupont;Jean;;1;5;R2.01 Capacité;57,5;0;0;0`]).expect(201);
      expect(bodyOf<ImportBody>(res).skippedSlots).toEqual([]);
      const slots = await prisma.slot.findMany({ where: { weekId: weekIds.get(5) } });
      expect(slots.map((slot) => slot.durationMinutes)).toEqual([CAPACITY]);
    });

    it('importe un créneau plus court placé après un créneau écarté', async () => {
      const res = await importer([
        `Dupont;Jean;;1;5;R2.01 Capacité;0;0;50;11`,
        `Dupont;Jean;;1;5;R2.01 Capacité;0;0;8;11`,
        `Dupont;Jean;;1;5;R2.01 Capacité;0;0;7;11`,
      ]).expect(201);
      const body = bodyOf<ImportBody>(res);
      expect(body.importedCount).toBe(2);
      expect(body.skippedSlots).toHaveLength(1);
      const slots = await prisma.slot.findMany({
        where: { weekId: weekIds.get(5) },
        orderBy: { id: 'asc' },
      });
      expect(slots.map((slot) => slot.durationMinutes)).toEqual([3000, 420]);
    });

    describe('rangement par promotion', () => {
      let secondGroupId = 0;
      let secondSubgroupId = 0;

      beforeAll(async () => {
        // Le tri par nom place « BUT3 » après « BUT2 » : c'est la 2e promotion de l'année
        const promotion = await prisma.promotion.create({
          data: { name: `BUT3 ${tag}`, yearId: capYearId },
        });
        const group = await prisma.group.create({
          data: {
            promotionId: promotion.id,
            name: 'G4',
            subgroups: { create: [{ name: 'G4A' }, { name: 'G4B' }] },
          },
          include: { subgroups: { orderBy: { name: 'asc' } } },
        });
        secondGroupId = group.id;
        secondSubgroupId = group.subgroups[0]!.id;
      });

      it('range chaque ligne dans la promotion de son année et écarte les codes introuvables', async () => {
        const res = await importer([
          `Dupont;Jean;;2;5;R2.01 Capacité;0;0;1;211`,
          `Dupont;Jean;;2;5;R2.01 Capacité;0;1;0;21`,
          `Dupont;Jean;;2;5;R2.01 Capacité;0;1;0;29`,
        ]).expect(201);
        const body = bodyOf<ImportBody>(res);
        expect(body.importedCount).toBe(2);
        expect(body.skippedSlots).toHaveLength(1);
        expect(body.skippedSlots[0]).toMatchObject({ weekName: 'S05', audience: '29' });
        expect(body.skippedSlots[0]?.reason).toContain('Groupe introuvable');
        expect(body.skippedSlots[0]?.reason).toContain(`BUT3 ${tag}`);

        const slots = await prisma.slot.findMany({
          where: { weekId: weekIds.get(5) },
          orderBy: { id: 'asc' },
        });
        expect(slots).toHaveLength(2);
        expect(slots[0]).toMatchObject({
          promotionId: null,
          groupId: null,
          subgroupId: secondSubgroupId,
        });
        expect(slots[1]).toMatchObject({
          promotionId: null,
          groupId: secondGroupId,
          subgroupId: null,
        });
      });
    });
  });
});

describe('Salles indisponibles sur un horaire', () => {
  let amphiId = 0;
  let souhaitId = 0;

  const check = async (body: Record<string, unknown>) =>
    bodyOf<AvailabilityConflicts>(
      await request(asAdmin.getHttpServer())
        .post('/api/slots/check-availability')
        .send({ weekId, weekday: 'MONDAY', teacherIds: [], roomIds: [amphiId], ...body })
        .expect(200),
    );

  beforeAll(async () => {
    // Un amphi fermé le lundi de 08:00 à 12:00 (strict), et une salle seulement « à éviter » à ce
    // moment (flexible) : seule la première bloque.
    const amphi = await prisma.room.create({
      data: { name: `Amphi cal ${tag}`, seatCapacity: 200, computerCapacity: 0, examCapacity: 100 },
    });
    const souhait = await prisma.room.create({
      data: {
        name: `Salle souhait ${tag}`,
        seatCapacity: 30,
        computerCapacity: 0,
        examCapacity: 15,
      },
    });
    amphiId = amphi.id;
    souhaitId = souhait.id;
    const monday = {
      yearId,
      weekday: 'MONDAY' as const,
      recurrent: true,
      startTime: new Date('1970-01-01T08:00:00Z'),
      endTime: new Date('1970-01-01T12:00:00Z'),
    };
    await prisma.roomAvailability.create({
      data: {
        ...monday,
        roomId: amphiId,
        kind: 'UNAVAILABLE',
        nature: 'STRICT',
        reason: 'Cours magistral de la licence',
      },
    });
    await prisma.roomAvailability.create({
      data: { ...monday, roomId: souhaitId, kind: 'UNAVAILABLE', nature: 'FLEXIBLE' },
    });
  });

  afterAll(async () => {
    await prisma.room.deleteMany({ where: { id: { in: [amphiId, souhaitId] } } });
  });

  it('grise et nomme une salle dont l’indisponibilité recouvre le cours, du début à la fin', async () => {
    // Le cours commence avant la fin de l'indisponibilité : la salle est inutilisable
    const found = await check({ startTime: '11:00', endTime: '13:00' });
    expect(found.allBusyRoomIds).toContain(amphiId);
    expect(found.busyRooms).toEqual([`Amphi cal ${tag}`]);
    // La cause est dite telle quelle : indisponible, avec le motif saisi
    expect(found.roomStatuses).toEqual([
      { roomId: amphiId, kind: 'UNAVAILABLE', detail: 'Cours magistral de la licence' },
    ]);

    // Un cours entièrement dans la plage l'est aussi, et un cours qui l'englobe
    expect((await check({ startTime: '09:00', endTime: '10:00' })).allBusyRoomIds).toContain(
      amphiId,
    );
    expect((await check({ startTime: '08:00', endTime: '14:00' })).allBusyRoomIds).toContain(
      amphiId,
    );
  });

  it('laisse la salle disponible juste après la plage, ou un autre jour', async () => {
    expect((await check({ startTime: '12:00', endTime: '14:00' })).allBusyRoomIds).not.toContain(
      amphiId,
    );
    expect(
      (await check({ weekday: 'TUESDAY', startTime: '09:00', endTime: '11:00' })).busyRooms,
    ).toEqual([]);
  });

  it('ne grise pas une salle dont la plage n’est que souhaitée (flexible)', async () => {
    const found = await check({ startTime: '09:00', endTime: '11:00', roomIds: [souhaitId] });
    expect(found.allBusyRoomIds).not.toContain(souhaitId);
    expect(found.busyRooms).toEqual([]);
  });
});

describe('Motif d’une indisponibilité de salle et cause affichée', () => {
  let motifRoomId = 0;
  let sansMotifRoomId = 0;
  let occupeeEtFermeeId = 0;
  let seriesId = '';

  const status = async (room: number, body: Record<string, unknown> = {}) => {
    const found = bodyOf<AvailabilityConflicts>(
      await request(asAdmin.getHttpServer())
        .post('/api/slots/check-availability')
        .send({
          weekId,
          weekday: 'MONDAY',
          startTime: '09:00',
          endTime: '10:00',
          teacherIds: [],
          roomIds: [room],
          ...body,
        })
        .expect(200),
    );
    return found.roomStatuses.find((entry) => entry.roomId === room);
  };

  beforeAll(async () => {
    const make = async (name: string) =>
      (
        await prisma.room.create({
          data: { name: `${name} ${tag}`, seatCapacity: 30, computerCapacity: 0, examCapacity: 15 },
        })
      ).id;
    motifRoomId = await make('Salle motif');
    sansMotifRoomId = await make('Salle sans motif');
    occupeeEtFermeeId = await make('Salle prise et fermée');
  });

  afterAll(async () => {
    await prisma.timetableEntry.deleteMany({
      where: { rooms: { some: { roomId: occupeeEtFermeeId } } },
    });
    await prisma.room.deleteMany({
      where: { id: { in: [motifRoomId, sansMotifRoomId, occupeeEtFermeeId] } },
    });
  });

  const addAvailability = (room: number, body: Record<string, unknown>) =>
    request(asAdmin.getHttpServer())
      .post(`/api/rooms/${room}/availabilities`)
      .send({
        yearId,
        weekday: 'MONDAY',
        startTime: '08:00',
        endTime: '12:00',
        kind: 'UNAVAILABLE',
        ...body,
      });

  it('enregistre le motif (espaces retirés), le renvoie, puis le garde ou l’efface sur la série', async () => {
    const created = bodyOf<Availability[]>(
      await addAvailability(motifRoomId, { reason: '  Travaux  ' }).expect(201),
    );
    expect(created.length).toBeGreaterThan(0);
    expect(created.every((rule) => rule.reason === 'Travaux')).toBe(true);
    seriesId = created[0]!.seriesId!;

    // Modifier la série sans parler du motif le garde
    const kept = bodyOf<Availability[]>(
      await request(asAdmin.getHttpServer())
        .patch(`/api/room-availabilities/series/${seriesId}`)
        .send({ weekday: 'MONDAY', startTime: '08:00', endTime: '11:00', kind: 'UNAVAILABLE' })
        .expect(200),
    );
    expect(kept.every((rule) => rule.reason === 'Travaux')).toBe(true);

    // Un motif vide l'efface : la série n'a plus de motif
    const cleared = bodyOf<Availability[]>(
      await request(asAdmin.getHttpServer())
        .patch(`/api/room-availabilities/series/${seriesId}`)
        .send({
          weekday: 'MONDAY',
          startTime: '08:00',
          endTime: '11:00',
          kind: 'UNAVAILABLE',
          reason: '   ',
        })
        .expect(200),
    );
    expect(cleared.every((rule) => rule.reason === null)).toBe(true);
  });

  it('refuse un motif trop long', async () => {
    await addAvailability(sansMotifRoomId, { reason: 'x'.repeat(201) }).expect(400);
  });

  it('dit « indisponible » sans motif quand aucun n’est saisi, et avec le motif sinon', async () => {
    // La série de la salle « motif » n'a plus de motif depuis le test précédent
    expect(await status(motifRoomId)).toEqual({
      roomId: motifRoomId,
      kind: 'UNAVAILABLE',
      detail: null,
    });
    await request(asAdmin.getHttpServer())
      .patch(`/api/room-availabilities/series/${seriesId}`)
      .send({
        weekday: 'MONDAY',
        startTime: '08:00',
        endTime: '11:00',
        kind: 'UNAVAILABLE',
        reason: 'Travaux',
      })
      .expect(200);
    expect(await status(motifRoomId)).toEqual({
      roomId: motifRoomId,
      kind: 'UNAVAILABLE',
      detail: 'Travaux',
    });
  });

  it('ne dit qu’une cause : l’indisponibilité prime sur l’occupation', async () => {
    await addAvailability(occupeeEtFermeeId, { reason: 'Fermée' }).expect(201);
    await prisma.timetableEntry.create({
      data: {
        weekId,
        promotionId,
        teachingId,
        courseType: 'CM',
        weekday: 'MONDAY',
        startTime: new Date('1970-01-01T09:00:00Z'),
        durationMinutes: 60,
        rooms: { create: { roomId: occupeeEtFermeeId } },
      },
    });

    const found = bodyOf<AvailabilityConflicts>(
      await request(asAdmin.getHttpServer())
        .post('/api/slots/check-availability')
        .send({
          weekId,
          weekday: 'MONDAY',
          startTime: '09:00',
          endTime: '10:00',
          teacherIds: [],
          roomIds: [occupeeEtFermeeId],
        })
        .expect(200),
    );
    expect(found.roomStatuses.filter(({ roomId }) => roomId === occupeeEtFermeeId)).toEqual([
      { roomId: occupeeEtFermeeId, kind: 'UNAVAILABLE', detail: 'Fermée' },
    ]);
  });
});
