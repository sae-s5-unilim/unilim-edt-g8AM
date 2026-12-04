import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type {
  AbsentTeacherEntry,
  ApiError,
  PlacementOptionsResponse,
  TimetableEntry,
  WaitingCounts,
} from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WEEK_LOCK_NAMESPACE } from '../src/common/week-lock';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Emploi du temps : lecture d'une semaine, ajout à la main, déplacement.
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
  // Liens NoAction : un test arrêté en route les laisse, et ils bloqueraient la suppression des
  // enseignants de l'année
  await prisma.slotTeacher.deleteMany({ where: { teacher: { yearId } } });
  await prisma.timetableEntryTeacher.deleteMany({ where: { teacher: { yearId } } });
  await prisma.teacherAvailability.deleteMany({ where: { teacher: { yearId } } });
  await prisma.teacher.deleteMany({ where: { yearId } });
  await prisma.year.deleteMany({ where: { id: yearId } });
  await prisma.room.deleteMany({ where: { id: roomId } });
  await prisma.user.deleteMany({
    where: {
      username: {
        in: [
          admin,
          viewer,
          `prof-${tag}`,
          `prof2-${tag}`,
          `prof-split-${tag}`,
          `prof-query-${tag}`,
        ],
      },
    },
  });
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

  it('pour un groupe, renvoie ses cours, ceux de ses sous-groupes et de sa promotion, pas ceux d’un autre groupe', async () => {
    const found = await list(`weekId=${weekId}&groupId=${groupAId}`);
    const ids = found.map((entry) => entry.id);
    expect(ids).toContain(entries.cm);
    expect(ids).toContain(entries.tdA);
    expect(ids).not.toContain(entries.tdB);
    // Un étudiant du groupe est dans l'un de ses sous-groupes : leurs TP s'affichent aussi.
    expect(ids).toContain(entries.tp);
  });

  it('pour un sous-groupe, renvoie aussi les cours de son groupe et de sa promotion', async () => {
    const found = await list(`weekId=${weekId}&subgroupId=${subgroupId}`);
    const ids = found.map((entry) => entry.id);
    expect(ids).toContain(entries.tp);
    expect(ids).toContain(entries.tdA);
    expect(ids).toContain(entries.cm);
    expect(ids).not.toContain(entries.tdB);
  });

  it('pour un enseignant, renvoie les cours où il est assigné directement ou via un créneau', async () => {
    const user = await prisma.user.create({
      data: {
        username: `prof-query-${tag}`,
        email: `prof-query-${tag}@example.com`,
        firstName: 'Test',
        lastName: 'Prof',
        acronym: `Q${tag.slice(0, 2)}`,
        role: 'VIEWER',
      },
    });
    const teacher = await prisma.teacher.create({
      data: { userId: user.id, yearId },
    });
    await prisma.timetableEntryTeacher.create({
      data: { timetableEntryId: entries.cm, teacherId: teacher.id },
    });

    const slot = await prisma.slot.create({
      data: {
        weekId,
        teachingId,
        courseType: 'TD',
        promotionId,
        durationMinutes: 90,
        teachers: { create: { teacherId: teacher.id } },
      },
    });
    const entryWithSlot = await prisma.timetableEntry.create({
      data: {
        weekId,
        teachingId,
        courseType: 'TD',
        promotionId,
        durationMinutes: 90,
        weekday: 'FRIDAY',
        startTime: new Date('1970-01-01T14:00:00Z'),
        slotId: slot.id,
      },
    });

    const foundWeek = await list(`weekId=${weekId}&teacherId=${teacher.id}`);
    expect(foundWeek.map((e) => e.id)).toEqual([entries.cm, entryWithSlot.id]);
    expect(foundWeek.find((e) => e.id === entryWithSlot.id)?.teachers).toEqual([
      { id: teacher.id, acronym: user.acronym, firstName: user.firstName, lastName: user.lastName },
    ]);

    const foundAll = await list(`teacherId=${teacher.id}`);
    expect(foundAll.map((e) => e.id)).toEqual([entries.cm, entryWithSlot.id]);

    await prisma.timetableEntry.delete({ where: { id: entryWithSlot.id } });
    await prisma.slotTeacher.deleteMany({ where: { slotId: slot.id } });
    await prisma.slot.delete({ where: { id: slot.id } });
    await prisma.timetableEntryTeacher.deleteMany({ where: { teacherId: teacher.id } });
    await prisma.teacher.delete({ where: { id: teacher.id } });
    await prisma.user.delete({ where: { id: user.id } });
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

  it('impose le public correspondant au type de cours', async () => {
    const post = (body: object) =>
      request(asAdmin.getHttpServer())
        .post(`/api/weeks/${weekId}/timetable-entries`)
        .send({ promotionId, teachingId, durationMinutes: 60, ...body })
        .expect(400);

    // CM sur un groupe ou un sous-groupe
    await post({ courseType: 'CM', groupId: groupAId });
    await post({ courseType: 'CM', subgroupId });
    // TD sur toute la promotion ou sur un sous-groupe
    await post({ courseType: 'TD' });
    await post({ courseType: 'TD', subgroupId });
    // TP sur toute la promotion ou sur un groupe
    await post({ courseType: 'TP' });
    await post({ courseType: 'TP', groupId: groupAId });
  });

  it('refuse un groupe ou un sous-groupe d’une autre promotion', async () => {
    const other = await prisma.promotion.create({ data: { yearId, name: `BUT2 ${tag}` } });

    for (const body of [
      { courseType: 'TD', groupId: groupAId },
      { courseType: 'TP', subgroupId },
    ]) {
      await request(asAdmin.getHttpServer())
        .post(`/api/weeks/${weekId}/timetable-entries`)
        .send({ promotionId: other.id, teachingId, durationMinutes: 60, ...body })
        .expect(400);
    }

    await prisma.promotion.delete({ where: { id: other.id } });
  });

  it('refuse un cours posé là où les étudiants ont déjà cours, en donnant la raison', async () => {
    // Le TD du groupe A occupe le mardi de 10:00 à 12:00 : son sous-groupe n'est pas libre
    const res = await request(asAdmin.getHttpServer())
      .post(`/api/weeks/${weekId}/timetable-entries`)
      .send({
        promotionId,
        subgroupId,
        teachingId,
        courseType: 'TP',
        durationMinutes: 60,
        weekday: 'TUESDAY',
        startTime: '10:00',
      })
      .expect(400);
    // Le refus nomme le cours qui gêne
    expect(bodyOf<ApiError>(res).details?.map((detail) => detail.message)).toContain(
      'A a déjà Test EDT (TD) de 10:00 à 12:00.',
    );
  });

  it('autorise un cours en autonomie', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post(`/api/weeks/${weekId}/timetable-entries`)
      .send({
        promotionId,
        teachingId,
        courseType: 'CM',
        durationMinutes: 60,
        isAutonomous: true,
      })
      .expect(201);

    const created = bodyOf<TimetableEntry>(res);
    expect(created.isAutonomous).toBe(true);
    expect(created.isEvaluation).toBe(false);

    await request(asAdmin.getHttpServer())
      .delete(`/api/timetable-entries/${created.id}`)
      .expect(204);
  });

  it('réserve le tiers temps ajouté d’une évaluation, pas celui compris dans la durée', async () => {
    // Le TD du groupe A commence le mardi à 10:00. Une évaluation de 2 h à 08:00 tient avec le
    // tiers temps compris ; ajouté (2 h 40, 3 h réservées), il déborde sur le TD.
    const evaluation = {
      promotionId,
      teachingId,
      courseType: 'CM',
      durationMinutes: 120,
      isEvaluation: true,
      weekday: 'TUESDAY',
      startTime: '08:00',
    };
    const res = await request(asAdmin.getHttpServer())
      .post(`/api/weeks/${weekId}/timetable-entries`)
      .send({ ...evaluation, isExtraTimeIncluded: true })
      .expect(201);
    const created = bodyOf<TimetableEntry>(res);
    expect(created.isExtraTimeIncluded).toBe(true);
    expect(created.extraTimeMinutes).toBeNull();

    // Passer le tiers temps en « ajouté » sur le cours posé revérifie son placement.
    await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${created.id}`)
      .send({ isExtraTimeIncluded: false })
      .expect(400);

    await request(asAdmin.getHttpServer())
      .delete(`/api/timetable-entries/${created.id}`)
      .expect(204);

    await request(asAdmin.getHttpServer())
      .post(`/api/weeks/${weekId}/timetable-entries`)
      .send({ ...evaluation, isExtraTimeIncluded: false })
      .expect(400);
  });

  it('refuse un cours à la fois évaluation et en autonomie', async () => {
    await request(asAdmin.getHttpServer())
      .post(`/api/weeks/${weekId}/timetable-entries`)
      .send({
        promotionId,
        teachingId,
        courseType: 'CM',
        durationMinutes: 60,
        isEvaluation: true,
        isAutonomous: true,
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

  describe('placement-options (#58)', () => {
    it('calcule la grille de disponibilité en respectant les contraintes métier', async () => {
      const res = await request(asAdmin.getHttpServer())
        .get(`/api/weeks/${weekId}/placement-options?timetableId=${entries.cm}`)
        .expect(200);

      const data = bodyOf<PlacementOptionsResponse>(res);
      expect(data.duration).toBe(120);
      expect(data.availability).toBeDefined();

      // 1. Pause déjeuner (12h-14h) : un cours de 2h (120 min) placé à 12:00 ou 12:30 ne laisse pas 1h libre
      expect(data.availability[0]?.['12:00']).toBe(false);
      expect(data.availability[0]?.['12:30']).toBe(false);

      // 2. Pas de CM en même temps que TD : le TD du groupe A a lieu mardi à 10:00 (10:00 - 12:00)
      // Donc pour le CM de la promo, le mardi à 10:00 doit être interdit
      expect(data.availability[1]?.['10:00']).toBe(false);

      // 3. Un créneau libre sans conflit d'étudiant ni prof : mardi après-midi à 14:00
      expect(data.availability[1]?.['14:00']).toBe(true);

      // 4. Samedi après-midi (après 12:00) est en dehors des horaires
      expect(data.availability[5]?.['14:00']).toBeUndefined();

      // 5. Chaque créneau refusé s'explique, aucun créneau libre n'a de raison (#294)
      for (const [day, times] of Object.entries(data.availability)) {
        for (const [time, free] of Object.entries(times)) {
          expect(data.reasons[Number(day)]?.[time] === undefined).toBe(free);
        }
      }
      expect(data.reasons[0]?.['12:00']?.join(' ')).toMatch(/pause déjeuner/);
      expect(data.reasons[1]?.['10:00']).toContain('A a déjà Test EDT (TD) de 10:00 à 12:00.');
    });

    it('permet à deux groupes disjoints (TD A et TD B) d’avoir cours en même temps', async () => {
      const res = await request(asAdmin.getHttpServer())
        .get(`/api/weeks/${weekId}/placement-options?timetableId=${entries.tdB}`)
        .expect(200);

      const data = bodyOf<PlacementOptionsResponse>(res);
      // Le TD A a lieu le mardi à 10:00 (index 1). Pour le TD B, ce créneau est libre car groupe B != groupe A
      expect(data.availability[1]?.['10:00']).toBe(true);
    });

    it('bloque les créneaux où l’enseignant a déjà cours ou est indisponible', async () => {
      const user = await prisma.user.create({
        data: {
          username: `prof-${tag}`,
          email: `prof-${tag}@example.com`,
          firstName: 'Jean',
          lastName: 'Prof',
          acronym: `P${tag.slice(0, 2)}`,
          role: 'VIEWER',
        },
      });
      const teacher = await prisma.teacher.create({
        data: { userId: user.id, yearId },
      });

      // L'assigner à entries.cm (lundi 08:00 - 10:00)
      await prisma.timetableEntryTeacher.create({
        data: { timetableEntryId: entries.cm, teacherId: teacher.id },
      });
      // Et l'assigner à entries.tdB
      await prisma.timetableEntryTeacher.create({
        data: { timetableEntryId: entries.tdB, teacherId: teacher.id },
      });

      // 1. Conflit prof : entries.tdB ne peut pas être posé le lundi à 08:00 car l'enseignant a déjà entries.cm
      let res = await request(asAdmin.getHttpServer())
        .get(`/api/weeks/${weekId}/placement-options?timetableId=${entries.tdB}`)
        .expect(200);
      let data = bodyOf<PlacementOptionsResponse>(res);
      expect(data.availability[0]?.['08:00']).toBe(false);

      // 2. Indisponibilité prof : déclarer une indisponibilité le vendredi après-midi
      await prisma.teacherAvailability.create({
        data: {
          teacherId: teacher.id,
          weekId,
          weekday: 'FRIDAY',
          startTime: new Date('1970-01-01T14:00:00Z'),
          endTime: new Date('1970-01-01T18:00:00Z'),
          kind: 'UNAVAILABLE',
        },
      });

      res = await request(asAdmin.getHttpServer())
        .get(`/api/weeks/${weekId}/placement-options?timetableId=${entries.tdB}`)
        .expect(200);
      data = bodyOf<PlacementOptionsResponse>(res);
      // Vendredi (index 4) à 14:00 est bloqué par l'indisponibilité stricte
      expect(data.availability[4]?.['14:00']).toBe(false);
      // Mais vendredi matin à 09:00 est libre
      expect(data.availability[4]?.['09:00']).toBe(true);

      // 3. Indisponibilité prof souhaitée (flexible) : ne bloque pas le placement manuel
      await prisma.teacherAvailability.create({
        data: {
          teacherId: teacher.id,
          weekId,
          weekday: 'THURSDAY',
          startTime: new Date('1970-01-01T14:00:00Z'),
          endTime: new Date('1970-01-01T18:00:00Z'),
          kind: 'UNAVAILABLE',
          nature: 'FLEXIBLE',
        },
      });

      res = await request(asAdmin.getHttpServer())
        .get(`/api/weeks/${weekId}/placement-options?timetableId=${entries.tdB}`)
        .expect(200);
      data = bodyOf<PlacementOptionsResponse>(res);
      // Jeudi (index 3) à 14:00 reste disponible au placement manuel malgré la plage souhaitée
      expect(data.availability[3]?.['14:00']).toBe(true);
    });

    it('explique chaque refus en nommant l’enseignant ou la salle en cause (#294)', async () => {
      const user = await prisma.user.create({
        data: {
          username: `prof2-${tag}`,
          email: `prof2-${tag}@example.com`,
          firstName: 'Anne',
          lastName: 'Explique',
          acronym: `Q${tag.slice(0, 2)}`,
          role: 'VIEWER',
        },
      });
      const teacher = await prisma.teacher.create({ data: { userId: user.id, yearId } });
      const room = await prisma.room.findUniqueOrThrow({ where: { id: roomId } });

      // Le cours à placer : groupe B, 1 h, avec l'enseignant et la salle. Il n'a pas de conflit
      // d'étudiants avec les cours du groupe A ci-dessous, seulement le reste.
      const probe = await prisma.timetableEntry.create({
        data: {
          weekId,
          promotionId,
          teachingId,
          groupId: groupBId,
          courseType: 'TD',
          durationMinutes: 60,
          weekday: null,
          startTime: null,
          teachers: { create: { teacherId: teacher.id } },
          rooms: { create: { roomId } },
        },
      });
      const placed = (
        weekday: 'THURSDAY' | 'FRIDAY',
        start: string,
        extra: { teacherId?: number; roomId?: number },
      ) =>
        prisma.timetableEntry.create({
          data: {
            weekId,
            promotionId,
            teachingId,
            groupId: groupAId,
            courseType: 'TD',
            durationMinutes: 60,
            weekday,
            startTime: new Date(`1970-01-01T${start}:00Z`),
            ...(extra.teacherId ? { teachers: { create: { teacherId: extra.teacherId } } } : {}),
            ...(extra.roomId ? { rooms: { create: { roomId: extra.roomId } } } : {}),
          },
        });
      // Vendredi 09:00 : l'enseignant a cours avec le groupe A. Jeudi 14:00 : la salle est prise.
      await placed('FRIDAY', '09:00', { teacherId: teacher.id });
      await placed('THURSDAY', '14:00', { roomId });
      // Mardi 14:00 : l'enseignant est indisponible. Lundi 15:00 : la salle est indisponible.
      await prisma.teacherAvailability.create({
        data: {
          teacherId: teacher.id,
          weekId,
          weekday: 'TUESDAY',
          startTime: new Date('1970-01-01T14:00:00Z'),
          endTime: new Date('1970-01-01T16:00:00Z'),
          kind: 'UNAVAILABLE',
        },
      });
      await prisma.roomAvailability.create({
        data: {
          roomId,
          yearId,
          weekId,
          weekday: 'MONDAY',
          startTime: new Date('1970-01-01T15:00:00Z'),
          endTime: new Date('1970-01-01T17:00:00Z'),
          kind: 'UNAVAILABLE',
        },
      });

      const res = await request(asAdmin.getHttpServer())
        .get(`/api/weeks/${weekId}/placement-options?timetableId=${probe.id}`)
        .expect(200);
      const data = bodyOf<PlacementOptionsResponse>(res);

      // Le cours qui gêne est nommé, avec son public
      expect(data.reasons[4]?.['09:00']).toEqual([
        'Anne Explique a déjà Test EDT (TD, A) de 09:00 à 10:00.',
      ]);
      expect(data.reasons[3]?.['14:00']).toEqual([
        `La salle ${room.name} est déjà occupée par Test EDT (TD, A) de 14:00 à 15:00.`,
      ]);
      expect(data.reasons[1]?.['14:00']).toEqual(['Anne Explique est indisponible à ce moment.']);
      expect(data.reasons[0]?.['15:00']).toEqual([
        `La salle ${room.name} est indisponible à ce moment.`,
      ]);

      // Un créneau libre n'a pas de raison.
      expect(data.availability[2]?.['10:00']).toBe(true);
      expect(data.reasons[2]?.['10:00']).toBeUndefined();
    });

    it('garde 1 h de pause déjeuner entre 12:00 et 14:00 (réglage par défaut de l’année)', async () => {
      // Le groupe B a cours le vendredi de 13:30 à 15:00
      await prisma.timetableEntry.create({
        data: {
          weekId,
          promotionId,
          teachingId,
          groupId: groupBId,
          courseType: 'TD',
          durationMinutes: 90,
          weekday: 'FRIDAY',
          startTime: new Date('1970-01-01T13:30:00Z'),
        },
      });
      const course = await prisma.timetableEntry.create({
        data: {
          weekId,
          promotionId,
          teachingId,
          groupId: groupBId,
          courseType: 'TD',
          durationMinutes: 60,
          weekday: null,
          startTime: null,
        },
      });

      const res = await request(asAdmin.getHttpServer())
        .get(`/api/weeks/${weekId}/placement-options?timetableId=${course.id}`)
        .expect(200);
      const data = bodyOf<PlacementOptionsResponse>(res);
      // Vendredi (index 4) : 11:30-12:30 laisse 12:30-13:30 libre (1 h)
      expect(data.availability[4]?.['11:30']).toBe(true);
      // 12:00-13:00 ne laisse que 30 min avant le cours de 13:30
      expect(data.availability[4]?.['12:00']).toBe(false);
      expect(data.reasons[4]?.['12:00']).toEqual([
        'Les étudiants n’auraient plus 1 h de pause déjeuner entre 12:00 et 14:00.',
      ]);
    });

    it('refuse le déplacement d’un cours vers un créneau invalide selon les règles (400)', async () => {
      // Tenter de déplacer le CM de la promo le mardi à 10:00 (en conflit avec TD A)
      await request(asAdmin.getHttpServer())
        .patch(`/api/timetable-entries/${entries.cm}`)
        .send({ weekday: 'TUESDAY', startTime: '10:00' })
        .expect(400);
    });

    it('renvoie 404 pour un cours inexistant et 400 si la semaine ne correspond pas', async () => {
      await request(asAdmin.getHttpServer())
        .get(`/api/weeks/${weekId}/placement-options?timetableId=999999`)
        .expect(404);

      await request(asAdmin.getHttpServer())
        .get(`/api/weeks/999999/placement-options?timetableId=${entries.cm}`)
        .expect(400);
    });
  });
});

describe('Verrouiller un cours', () => {
  const patch = (id: number, body: object) =>
    request(asAdmin.getHttpServer()).patch(`/api/timetable-entries/${id}`).send(body);

  it('verrouille puis déverrouille un cours posé dans la grille', async () => {
    const locked = bodyOf<TimetableEntry>(await patch(entries.tdB, { isLocked: true }).expect(200));
    expect(locked.isLocked).toBe(true);

    const unlocked = bodyOf<TimetableEntry>(
      await patch(entries.tdB, { isLocked: false }).expect(200),
    );
    expect(unlocked.isLocked).toBe(false);
  });

  it('refuse de verrouiller un cours en attente, à la création comme à la modification', async () => {
    await request(asAdmin.getHttpServer())
      .post(`/api/weeks/${weekId}/timetable-entries`)
      .send({ promotionId, teachingId, courseType: 'CM', durationMinutes: 60, isLocked: true })
      .expect(400);

    const res = await request(asAdmin.getHttpServer())
      .post(`/api/weeks/${weekId}/timetable-entries`)
      .send({ promotionId, teachingId, courseType: 'CM', durationMinutes: 60 })
      .expect(201);
    const waiting = bodyOf<TimetableEntry>(res);

    await patch(waiting.id, { isLocked: true }).expect(400);

    await request(asAdmin.getHttpServer())
      .delete(`/api/timetable-entries/${waiting.id}`)
      .expect(204);
  });

  it('déverrouille un cours remis en attente', async () => {
    await patch(entries.tdB, { isLocked: true }).expect(200);

    const waiting = bodyOf<TimetableEntry>(
      await patch(entries.tdB, { weekday: null, startTime: null }).expect(200),
    );
    expect(waiting.weekday).toBeNull();
    expect(waiting.isLocked).toBe(false);

    await patch(entries.tdB, { weekday: 'THURSDAY', startTime: '08:00' }).expect(200);
  });

  it('enregistre l’autonomie d’un cours posé', async () => {
    const autonomous = bodyOf<TimetableEntry>(
      await patch(entries.tdB, { isAutonomous: true }).expect(200),
    );
    expect(autonomous.isAutonomous).toBe(true);

    await patch(entries.tdB, { isAutonomous: false }).expect(200);
  });
});

describe('Dupliquer un cours', () => {
  const duplicate = (app: INestApplication<App>, id: number) =>
    request(app.getHttpServer()).post(`/api/timetable-entries/${id}/duplicate`);

  it('crée une copie en attente, non verrouillée, avec les mêmes salles', async () => {
    // L'original est posé, verrouillé et occupe une salle
    await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${entries.tdB}`)
      .send({ isLocked: true, roomIds: [roomId] })
      .expect(200);

    const copy = bodyOf<TimetableEntry>(await duplicate(asAdmin, entries.tdB).expect(201));

    expect(copy.id).not.toBe(entries.tdB);
    expect(copy).toMatchObject({
      weekId,
      groupId: groupBId,
      courseType: 'TD',
      durationMinutes: 120,
      weekday: null,
      startTime: null,
      slotId: null,
      isLocked: false,
    });
    expect(copy.rooms.map((room) => room.id)).toEqual([roomId]);

    // Remise en place pour les autres tests
    await request(asAdmin.getHttpServer()).delete(`/api/timetable-entries/${copy.id}`).expect(204);
    await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${entries.tdB}`)
      .send({ isLocked: false, roomIds: [] })
      .expect(200);
  });

  it('refuse un utilisateur sans droits, et renvoie 404 pour un cours inconnu', async () => {
    await duplicate(asViewer, entries.tdB).expect(403);
    await duplicate(asAdmin, 999999999).expect(404);
  });
});

describe('Changer le public d’un cours', () => {
  const add = async (body: object) =>
    bodyOf<TimetableEntry>(
      await request(asAdmin.getHttpServer())
        .post(`/api/weeks/${weekId}/timetable-entries`)
        .send({ promotionId, teachingId, durationMinutes: 60, ...body })
        .expect(201),
    );
  const patch = (id: number, body: object) =>
    request(asAdmin.getHttpServer()).patch(`/api/timetable-entries/${id}`).send(body);
  const remove = (id: number) =>
    request(asAdmin.getHttpServer()).delete(`/api/timetable-entries/${id}`).expect(204);

  it('place un TD dans un autre groupe de sa promotion', async () => {
    const td = await add({ courseType: 'TD', groupId: groupAId });

    const res = await patch(td.id, { groupId: groupBId, subgroupId: null }).expect(200);
    expect(bodyOf<TimetableEntry>(res)).toMatchObject({ groupId: groupBId, subgroupId: null });

    await remove(td.id);
  });

  it('impose le public correspondant au type de cours', async () => {
    const td = await add({ courseType: 'TD', groupId: groupAId });
    const tp = await add({ courseType: 'TP', subgroupId });
    const cm = await add({ courseType: 'CM' });

    // TD sur la promotion entière ou sur un sous-groupe
    await patch(td.id, { groupId: null, subgroupId: null }).expect(400);
    await patch(td.id, { groupId: null, subgroupId }).expect(400);
    // TP sur la promotion entière ou sur un groupe
    await patch(tp.id, { groupId: null, subgroupId: null }).expect(400);
    await patch(tp.id, { groupId: groupBId, subgroupId: null }).expect(400);
    // CM sur un groupe
    await patch(cm.id, { groupId: groupAId, subgroupId: null }).expect(400);
    // Un refus ne change rien
    const unchanged = bodyOf<TimetableEntry>(
      await request(asAdmin.getHttpServer()).get(`/api/timetable-entries/${td.id}`).expect(200),
    );
    expect(unchanged.groupId).toBe(groupAId);

    await Promise.all([remove(td.id), remove(tp.id), remove(cm.id)]);
  });

  it('refuse un groupe d’une autre promotion et renvoie 404 pour un groupe inconnu', async () => {
    const td = await add({ courseType: 'TD', groupId: groupAId });
    const other = await prisma.promotion.create({ data: { yearId, name: `BUT3 ${tag}` } });
    const foreign = await prisma.group.create({ data: { promotionId: other.id, name: 'Z' } });

    await patch(td.id, { groupId: foreign.id, subgroupId: null }).expect(400);
    await patch(td.id, { groupId: foreign.id + 100_000, subgroupId: null }).expect(404);

    await remove(td.id);
    await prisma.group.delete({ where: { id: foreign.id } });
    await prisma.promotion.delete({ where: { id: other.id } });
  });
});

describe('Cours en attente', () => {
  const create = async (body: object): Promise<TimetableEntry> =>
    bodyOf<TimetableEntry>(
      await request(asAdmin.getHttpServer())
        .post(`/api/weeks/${weekId}/timetable-entries`)
        .send({ promotionId, teachingId, durationMinutes: 60, ...body })
        .expect(201),
    );
  const counts = async (): Promise<WaitingCounts> =>
    bodyOf<WaitingCounts>(
      await request(asViewer.getHttpServer())
        .get(`/api/weeks/${weekId}/waiting-counts`)
        .expect(200),
    );

  it('compte pour chaque public les cours que sa zone d’attente affiche', async () => {
    const before = await counts();
    const created = [
      await create({ courseType: 'CM' }),
      await create({ courseType: 'TD', groupId: groupAId }),
      await create({ courseType: 'TD', groupId: groupAId }),
      // Un TP vise un sous-groupe : la SAE est le troisième cours en attente du groupe
      await create({ courseType: 'SAE', groupId: groupAId }),
      await create({ courseType: 'TP', subgroupId }),
      // Un cours posé dans la grille n'est pas en attente.
      await create({ courseType: 'TD', groupId: groupBId, weekday: 'FRIDAY', startTime: '08:00' }),
    ];

    const after = await counts();
    const gained = (kind: keyof WaitingCounts, id: number) =>
      (after[kind][id] ?? 0) - (before[kind][id] ?? 0);
    // La promotion voit ses 5 cours en attente ; le groupe A, ses 3, le TP de son sous-groupe et
    // le CM ; son sous-groupe, son TP, les 3 du groupe A et le CM ; le groupe B, le CM seulement.
    expect(gained('promotions', promotionId)).toBe(5);
    expect(gained('groups', groupAId)).toBe(5);
    expect(gained('subgroups', subgroupId)).toBe(5);
    expect(gained('groups', groupBId)).toBe(1);

    for (const entry of created) {
      await request(asAdmin.getHttpServer())
        .delete(`/api/timetable-entries/${entry.id}`)
        .expect(204);
    }
  });

  it('renvoie 404 pour une semaine inconnue', async () => {
    await request(asViewer.getHttpServer()).get('/api/weeks/999999999/waiting-counts').expect(404);
  });

  it('efface le motif de refus quand le cours est posé dans la grille', async () => {
    const waiting = await create({ courseType: 'CM' });
    await prisma.timetableEntry.update({
      where: { id: waiting.id },
      data: { unplacedReason: 'Aucune salle assez grande.' },
    });

    const listed = await list(`weekId=${weekId}&promotionId=${promotionId}`);
    expect(listed.find((entry) => entry.id === waiting.id)?.unplacedReason).toBe(
      'Aucune salle assez grande.',
    );

    const placed = bodyOf<TimetableEntry>(
      await request(asAdmin.getHttpServer())
        .patch(`/api/timetable-entries/${waiting.id}`)
        .send({ weekday: 'SATURDAY', startTime: '08:00' })
        .expect(200),
    );
    expect(placed.unplacedReason).toBeNull();

    await request(asAdmin.getHttpServer())
      .delete(`/api/timetable-entries/${waiting.id}`)
      .expect(204);
  });
});

describe('Placer malgré un enseignant indisponible', () => {
  it('demande confirmation (409), puis place quand on confirme', async () => {
    const user = await prisma.user.create({
      data: {
        username: `force-${tag}`,
        email: `force-${tag}@example.com`,
        firstName: 'Ana',
        lastName: 'Force',
        acronym: `F${tag.slice(0, 2)}`,
        role: 'VIEWER',
      },
    });
    const teacher = await prisma.teacher.create({ data: { userId: user.id, yearId } });
    // Indisponible (plage stricte) le mercredi de 10:00 à 12:00
    await prisma.teacherAvailability.create({
      data: {
        teacherId: teacher.id,
        weekId,
        weekday: 'WEDNESDAY',
        startTime: new Date('1970-01-01T10:00:00Z'),
        endTime: new Date('1970-01-01T12:00:00Z'),
        kind: 'UNAVAILABLE',
      },
    });
    const entry = bodyOf<TimetableEntry>(
      await request(asAdmin.getHttpServer())
        .post(`/api/weeks/${weekId}/timetable-entries`)
        .send({
          promotionId,
          groupId: groupBId,
          teachingId,
          courseType: 'TD',
          durationMinutes: 60,
          weekday: 'WEDNESDAY',
          startTime: '08:00',
          teacherIds: [teacher.id],
        })
        .expect(201),
    );

    const options = bodyOf<PlacementOptionsResponse>(
      await request(asAdmin.getHttpServer())
        .get(`/api/weeks/${weekId}/placement-options?timetableId=${entry.id}`)
        .expect(200),
    );
    expect(options.availability[2]?.['10:00']).toBe(false);
    expect(options.forceable[2]?.['10:00']).toBe(true);

    const move = { weekday: 'WEDNESDAY', startTime: '10:00' };
    const conflict = await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${entry.id}`)
      .send(move)
      .expect(409);
    expect(bodyOf<{ details: Array<{ message: string }> }>(conflict).details).toEqual([
      expect.objectContaining({ message: 'Ana Force est indisponible à ce moment.' }),
    ]);

    const placed = bodyOf<TimetableEntry>(
      await request(asAdmin.getHttpServer())
        .patch(`/api/timetable-entries/${entry.id}`)
        .send({ ...move, force: true })
        .expect(200),
    );
    expect(placed.startTime).toBe('10:00');
    expect(placed.weekday).toBe('WEDNESDAY');

    // Le cours est alors signalé, avec le nom de l'enseignant absent
    const absent = bodyOf<AbsentTeacherEntry[]>(
      await request(asAdmin.getHttpServer())
        .get(`/api/weeks/${weekId}/absent-teachers`)
        .expect(200),
    );
    expect(absent).toEqual([
      expect.objectContaining({
        id: entry.id,
        weekday: 'WEDNESDAY',
        startTime: '10:00',
        teachers: ['Ana Force'],
      }),
    ]);

    await request(asAdmin.getHttpServer()).delete(`/api/timetable-entries/${entry.id}`).expect(204);
    await prisma.teacherAvailability.deleteMany({ where: { teacherId: teacher.id } });
    await prisma.teacher.delete({ where: { id: teacher.id } });
    await prisma.user.delete({ where: { id: user.id } });
  });

  it('réserve la liste des enseignants absents à l’administrateur', async () => {
    await request(asViewer.getHttpServer()).get(`/api/weeks/${weekId}/absent-teachers`).expect(403);
    await request(asAdmin.getHttpServer()).get('/api/weeks/999999999/absent-teachers').expect(404);
  });

  it('refuse toujours un chevauchement, même confirmé', async () => {
    // Le TD du groupe A est le mardi à 10:00 : le CM de la promotion ne peut pas y aller
    await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${entries.cm}`)
      .send({ weekday: 'TUESDAY', startTime: '10:00', force: true })
      .expect(400);
  });
});

describe('Reporter un cours à une autre semaine', () => {
  let otherWeekId = 0;
  const add = async (body: object) =>
    bodyOf<TimetableEntry>(
      await request(asAdmin.getHttpServer())
        .post(`/api/weeks/${weekId}/timetable-entries`)
        .send({ promotionId, teachingId, durationMinutes: 60, courseType: 'CM', ...body })
        .expect(201),
    );
  const postpone = (app: INestApplication<App>, id: number, target: number) =>
    request(app.getHttpServer())
      .post(`/api/timetable-entries/${id}/postpone`)
      .send({ weekId: target });
  const get = async (id: number) =>
    bodyOf<TimetableEntry>(
      await request(asAdmin.getHttpServer()).get(`/api/timetable-entries/${id}`).expect(200),
    );

  beforeAll(async () => {
    otherWeekId = (await prisma.week.create({ data: { yearId, name: 'S02', number: 2 } })).id;
  });

  it('crée une copie en attente dans la semaine cible et gèle l’original', async () => {
    const original = await add({});

    const copy = bodyOf<TimetableEntry>(
      await postpone(asAdmin, original.id, otherWeekId).expect(201),
    );

    expect(copy).toMatchObject({
      weekId: otherWeekId,
      promotionId,
      courseType: 'CM',
      durationMinutes: 60,
      weekday: null,
      startTime: null,
      postponement: { role: 'COPY', entryId: original.id, weekId: weekId, weekName: 'S01' },
    });
    expect((await get(original.id)).postponement).toEqual({
      role: 'REFERENCE',
      entryId: copy.id,
      weekId: otherWeekId,
      weekName: 'S02',
      weekday: null,
      startTime: null,
      durationMinutes: 60,
    });

    // La copie garde les informations de l'original : seuls placement et salles changent
    const patchCopy = (body: object) =>
      request(asAdmin.getHttpServer()).patch(`/api/timetable-entries/${copy.id}`).send(body);
    await patchCopy({ durationMinutes: 90 }).expect(409);
    await patchCopy({ isEvaluation: true }).expect(409);
    await patchCopy({ teacherIds: [999999999] }).expect(409);
    await patchCopy({ groupId: groupAId, subgroupId: null }).expect(409);
    // Renvoyer les valeurs actuelles n'est pas un changement ; les salles se choisissent librement
    await patchCopy({
      durationMinutes: 60,
      isEvaluation: false,
      teacherIds: [],
      roomIds: [roomId],
    }).expect(200);
    expect(bodyOf<TimetableEntry>(await patchCopy({ roomIds: [] }).expect(200)).rooms).toEqual([]);

    // La référence est gelée et ne compte plus parmi les cours en attente
    const request403 = request(asAdmin.getHttpServer());
    await request403
      .patch(`/api/timetable-entries/${original.id}`)
      .send({ durationMinutes: 90 })
      .expect(409);
    await request403.delete(`/api/timetable-entries/${original.id}`).expect(409);
    const waiting = bodyOf<WaitingCounts>(
      await request(asAdmin.getHttpServer())
        .get(`/api/weeks/${otherWeekId}/waiting-counts`)
        .expect(200),
    );
    expect(waiting.promotions[promotionId]).toBe(1);

    // Une fois la copie placée, la référence dit où la retrouver dans la semaine de report
    await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${copy.id}`)
      .send({ weekday: 'SATURDAY', startTime: '08:00' })
      .expect(200);
    expect((await get(original.id)).postponement).toMatchObject({
      weekday: 'SATURDAY',
      startTime: '08:00',
      durationMinutes: 60,
    });

    // Supprimer la copie dégèle l'original
    await request(asAdmin.getHttpServer()).delete(`/api/timetable-entries/${copy.id}`).expect(204);
    expect((await get(original.id)).postponement).toBeNull();
    await request(asAdmin.getHttpServer())
      .patch(`/api/timetable-entries/${original.id}`)
      .send({ durationMinutes: 90 })
      .expect(200);
    await request(asAdmin.getHttpServer())
      .delete(`/api/timetable-entries/${original.id}`)
      .expect(204);
  });

  it('refuse un report de report, un cours placé et la semaine d’origine', async () => {
    const original = await add({});
    const copy = bodyOf<TimetableEntry>(
      await postpone(asAdmin, original.id, otherWeekId).expect(201),
    );

    // Ni la copie, ni la référence ne se reportent de nouveau
    await postpone(asAdmin, copy.id, weekId).expect(409);
    await postpone(asAdmin, original.id, otherWeekId).expect(409);

    // Un cours posé dans la grille ne se reporte pas
    const placed = await add({ weekday: 'SATURDAY', startTime: '08:00' });
    await postpone(asAdmin, placed.id, otherWeekId).expect(409);

    // Reporter vers la semaine du cours n'a pas de sens
    const waiting = await add({});
    await postpone(asAdmin, waiting.id, weekId).expect(400);
    await postpone(asAdmin, waiting.id, 999999999).expect(404);

    for (const id of [copy.id, original.id, placed.id, waiting.id]) {
      await request(asAdmin.getHttpServer()).delete(`/api/timetable-entries/${id}`).expect(204);
    }
  });

  it('refuse un utilisateur sans droits', async () => {
    const original = await add({});
    await postpone(asViewer, original.id, otherWeekId).expect(403);
    await request(asAdmin.getHttpServer())
      .delete(`/api/timetable-entries/${original.id}`)
      .expect(204);
  });
});

describe('Casser un TD en autonomie en TP', () => {
  /** Groupe C : sous-groupes C1 et C2 actifs, C0 archivé (premier par son nom). */
  let groupCId = 0;
  const subgroupIds: Record<'c0' | 'c1' | 'c2', number> = { c0: 0, c1: 0, c2: 0 };
  let otherWeekId = 0;

  const split = (app: INestApplication<App>, id: number) =>
    request(app.getHttpServer()).post(`/api/timetable-entries/${id}/split`);

  /** Un TD en autonomie du groupe C, en attente sauf indication contraire. */
  const td = async (data: Record<string, unknown> = {}) =>
    prisma.timetableEntry.create({
      data: {
        weekId,
        promotionId,
        teachingId,
        durationMinutes: 120,
        courseType: 'TD',
        groupId: groupCId,
        isAutonomous: true,
        ...data,
      },
    });

  beforeAll(async () => {
    const groupC = await prisma.group.create({
      data: {
        promotionId,
        name: 'C',
        subgroups: {
          create: [
            { name: 'C0', studentsCount: 12, archived: true },
            { name: 'C1', studentsCount: 12 },
            { name: 'C2', studentsCount: 12 },
          ],
        },
      },
      include: { subgroups: true },
    });
    groupCId = groupC.id;
    for (const subgroup of groupC.subgroups) {
      subgroupIds[subgroup.name.toLowerCase() as 'c0' | 'c1' | 'c2'] = subgroup.id;
    }
    otherWeekId = (await prisma.week.create({ data: { yearId, name: 'S09', number: 9 } })).id;
  });

  it('crée un TP par sous-groupe actif : le premier reprend la place du TD, les autres attendent', async () => {
    const slot = await prisma.slot.create({
      data: {
        weekId,
        teachingId,
        courseType: 'TD',
        groupId: groupCId,
        durationMinutes: 120,
        isAutonomous: true,
      },
    });
    const source = await td({
      slotId: slot.id,
      weekday: 'FRIDAY',
      startTime: new Date('1970-01-01T08:00:00Z'),
      rooms: { create: { roomId } },
    });

    const parts = bodyOf<TimetableEntry[]>(await split(asAdmin, source.id).expect(201));

    // Le sous-groupe archivé C0 n'a pas de TP
    expect(parts.map((part) => part.subgroupId)).toEqual([subgroupIds.c1, subgroupIds.c2]);
    expect(parts[0]).toMatchObject({
      id: source.id,
      slotId: slot.id,
      courseType: 'TP',
      groupId: null,
      weekday: 'FRIDAY',
      isAutonomous: true,
    });
    expect(parts[0]!.rooms.map((room) => room.id)).toEqual([roomId]);
    expect(parts[1]).toMatchObject({
      slotId: null,
      courseType: 'TP',
      groupId: null,
      weekday: null,
      startTime: null,
      durationMinutes: 120,
      isAutonomous: true,
      isLocked: false,
    });
    // Les deux TP restent reliés au créneau du TD : la génération les traite ensemble
    const stored = await prisma.timetableEntry.findMany({
      where: { id: { in: parts.map((part) => part.id) } },
      select: { splitFromSlotId: true },
    });
    expect(stored.map((row) => row.splitFromSlotId)).toEqual([slot.id, slot.id]);

    // Un TP ne se casse pas de nouveau
    await split(asAdmin, source.id).expect(400);
  });

  it('refuse un TD avec un enseignant, non autonome, ou une évaluation (400)', async () => {
    const user = await prisma.user.create({
      data: {
        username: `prof-split-${tag}`,
        email: `prof-split-${tag}@example.com`,
        firstName: 'Test',
        lastName: 'Prof',
        acronym: `S${tag.slice(0, 2)}`,
        role: 'VIEWER',
      },
    });
    const teacher = await prisma.teacher.create({ data: { userId: user.id, yearId } });
    const withTeacher = await td({ teachers: { create: { teacherId: teacher.id } } });
    await split(asAdmin, withTeacher.id).expect(400);

    await split(asAdmin, (await td({ isAutonomous: false })).id).expect(400);
    await split(asAdmin, (await td({ isEvaluation: true })).id).expect(400);
  });

  it('refuse un groupe qui n’a pas deux sous-groupes actifs (400)', async () => {
    const groupD = await prisma.group.create({
      data: {
        promotionId,
        name: 'D',
        subgroups: {
          create: [
            { name: 'D1', studentsCount: 12 },
            { name: 'D2', studentsCount: 12, archived: true },
          ],
        },
      },
    });
    const source = await td({ groupId: groupD.id });

    const res = await split(asAdmin, source.id).expect(400);

    expect(bodyOf<ApiError>(res).message).toContain('deux sous-groupes actifs');
  });

  it('refuse un cours reporté et sa copie (409)', async () => {
    const original = await td();
    const copy = bodyOf<TimetableEntry>(
      await request(asAdmin.getHttpServer())
        .post(`/api/timetable-entries/${original.id}/postpone`)
        .send({ weekId: otherWeekId })
        .expect(201),
    );

    await split(asAdmin, original.id).expect(409);
    await split(asAdmin, copy.id).expect(409);
  });

  it('refuse une semaine réalisée (409)', async () => {
    const completedWeek = await prisma.week.create({
      data: { yearId, name: 'S10', number: 10, isCompleted: true },
    });
    const source = await td({ weekId: completedWeek.id });

    await split(asAdmin, source.id).expect(409);

    const unchanged = await prisma.timetableEntry.findUniqueOrThrow({ where: { id: source.id } });
    expect(unchanged.courseType).toBe('TD');
  });

  it('refuse un utilisateur sans droits, et renvoie 404 pour un cours inconnu', async () => {
    await split(asViewer, (await td()).id).expect(403);
    await split(asAdmin, 999999999).expect(404);
  });
});

describe('Écritures simultanées sur une même semaine', () => {
  /** Un TD du groupe A le samedi à 10:00, dans la salle de test. */
  const slot = () => ({
    promotionId,
    groupId: groupAId,
    teachingId,
    courseType: 'TD',
    durationMinutes: 60,
    weekday: 'SATURDAY',
    startTime: '10:00',
    roomIds: [roomId],
  });
  const post = (body: object) =>
    request(asAdmin.getHttpServer()).post(`/api/weeks/${weekId}/timetable-entries`).send(body);
  const remove = (id: number) =>
    request(asAdmin.getHttpServer()).delete(`/api/timetable-entries/${id}`).expect(204);

  /**
   * Prend le verrou de la semaine comme le ferait une autre écriture, y réserve le créneau,
   * puis exécute `during` avant de valider. La réservation n'est pas encore validée pendant
   * `during` : sans verrou, une requête lancée à ce moment verrait le créneau libre.
   */
  async function whileRivalBooksSlot(during: () => Promise<void>): Promise<number> {
    return prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${WEEK_LOCK_NAMESPACE}::int, ${weekId}::int)`;
        const rival = await tx.timetableEntry.create({
          data: {
            weekId,
            promotionId,
            groupId: groupAId,
            teachingId,
            courseType: 'TD',
            durationMinutes: 60,
            weekday: 'SATURDAY',
            startTime: new Date('1970-01-01T10:00:00Z'),
            rooms: { create: { roomId } },
          },
        });
        await during();
        return rival.id;
      },
      { timeout: 10_000 },
    );
  }

  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  it('n’accepte qu’un seul de plusieurs ajouts lancés en même temps sur un créneau', async () => {
    const responses = await Promise.all(Array.from({ length: 5 }, () => post(slot())));

    const created = responses.filter((res) => res.status === 201);
    expect(responses.map((res) => res.status).sort()).toEqual([201, 400, 400, 400, 400]);

    await Promise.all(created.map((res) => remove(bodyOf<TimetableEntry>(res).id)));
  });

  it('fait attendre un ajout, puis le refuse si le créneau a été pris entre-temps', async () => {
    let settled = false;
    let pending: Promise<{ status: number }> | undefined;

    const rivalId = await whileRivalBooksSlot(async () => {
      pending = post(slot()).then((res) => {
        settled = true;
        return res;
      });
      // L'ajout doit rester bloqué tant que l'autre écriture n'est pas validée
      await pause(300);
      expect(settled).toBe(false);
    });

    expect((await pending)?.status).toBe(400);
    await remove(rivalId);
  });

  it('fait attendre un déplacement, puis le refuse si le créneau a été pris entre-temps', async () => {
    // Un cours en attente, qu'on tentera de poser sur le créneau disputé
    const waiting = bodyOf<TimetableEntry>(
      await post({ ...slot(), weekday: null, startTime: null }).expect(201),
    );
    let settled = false;
    let pending: Promise<{ status: number }> | undefined;

    const rivalId = await whileRivalBooksSlot(async () => {
      pending = request(asAdmin.getHttpServer())
        .patch(`/api/timetable-entries/${waiting.id}`)
        .send({ weekday: 'SATURDAY', startTime: '10:00' })
        .then((res) => {
          settled = true;
          return res;
        });
      await pause(300);
      expect(settled).toBe(false);
    });

    expect((await pending)?.status).toBe(400);
    await Promise.all([remove(rivalId), remove(waiting.id)]);
  });
});

describe('Cours par semaine d’une promotion', () => {
  /** Une année à part, pour que les autres tests n'ajoutent pas de cours dans les comptes. */
  let countYearId = 0;
  let firstWeekId = 0;
  let secondWeekId = 0;
  let countPromotionId = 0;

  beforeAll(async () => {
    const year = await prisma.year.create({
      data: {
        name: `EDT comptes ${tag}`,
        periodicity: 'SEMESTER',
        // Créées dans le désordre : la réponse suit les numéros, pas l'ordre de création
        weeks: {
          create: [
            { name: 'S02', number: 2 },
            { name: 'S01', number: 1 },
          ],
        },
        promotions: { create: { name: `BUT2 ${tag}` } },
      },
      include: { weeks: true, promotions: true },
    });
    countYearId = year.id;
    firstWeekId = year.weeks.find((week) => week.number === 1)!.id;
    secondWeekId = year.weeks.find((week) => week.number === 2)!.id;
    countPromotionId = year.promotions[0]!.id;

    const entry = (weekOfEntry: number, placed: boolean) =>
      prisma.timetableEntry.create({
        data: {
          weekId: weekOfEntry,
          promotionId: countPromotionId,
          teachingId,
          courseType: 'CM',
          durationMinutes: 60,
          ...(placed
            ? { weekday: 'MONDAY' as const, startTime: new Date('1970-01-01T08:00:00Z') }
            : {}),
        },
      });
    await entry(firstWeekId, true);
    await entry(firstWeekId, true);
    const copy = await entry(firstWeekId, false);
    await entry(secondWeekId, false);
    // Référence reportée en S01 : ni posée ni en attente, sa copie est le cours à placer
    const reference = await entry(secondWeekId, false);
    await prisma.timetableEntry.update({
      where: { id: reference.id },
      data: { postponedToId: copy.id },
    });
  });

  afterAll(async () => {
    await prisma.year.deleteMany({ where: { id: countYearId } });
  });

  const url = (year: number, query: string) => `/api/years/${year}/week-entry-counts${query}`;

  it('compte les cours posés et en attente de chaque semaine, dans l’ordre des numéros', async () => {
    const res = await request(asViewer.getHttpServer())
      .get(url(countYearId, `?promotionId=${countPromotionId}`))
      .expect(200);
    expect(res.body).toEqual([
      { weekId: firstWeekId, placed: 2, waiting: 1 },
      { weekId: secondWeekId, placed: 0, waiting: 1 },
    ]);
  });

  it('refuse une promotion d’une autre année, une année inconnue et une requête sans promotion', async () => {
    await request(asViewer.getHttpServer())
      .get(url(countYearId, `?promotionId=${promotionId}`))
      .expect(404);
    await request(asViewer.getHttpServer())
      .get(url(999_999_999, `?promotionId=${countPromotionId}`))
      .expect(404);
    await request(asViewer.getHttpServer()).get(url(countYearId, '')).expect(400);
  });
});
