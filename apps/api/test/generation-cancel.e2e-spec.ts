import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  GENERATION_NOTHING_TO_CANCEL_MESSAGE,
  type ApiError,
  type Generation,
} from '@unilim-edt/shared';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Annulation d'un lancement de génération : les demandes en attente ou en cours sont arrêtées, et
 * l'emploi du temps des promotions déjà écrites redevient celui d'avant. Le worker est simulé ici
 * (mêmes écritures et même copie que `solver/annulation.py`) ; son arrêt est testé dans solver/.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `cancel-admin-${tag}`;
const viewer = `cancel-viewer-${tag}`;
const teacherUser = `cancel-prof-${tag}`;

let asAdmin: INestApplication<App>;
let asViewer: INestApplication<App>;

/** Valent 0 tant que les données n'existent pas : le nettoyage ne vise alors aucune ligne. */
let yearId = 0;
let weekId = 0;
let promotionA = 0;
let promotionB = 0;
let teachingId = 0;
let teacherId = 0;
let roomId = 0;

beforeAll(async () => {
  for (const [username, role, acronym] of [
    [admin, 'ADMIN', 'N1'],
    [viewer, 'VIEWER', 'N2'],
    [teacherUser, 'VIEWER', 'N3'],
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
      name: `Annulation ${tag}`,
      periodicity: 'SEMESTER',
      weeks: { create: { name: 'S01', number: 1 } },
      promotions: { create: [{ name: `BUT1 ${tag}` }, { name: `BUT2 ${tag}` }] },
      teachings: {
        create: {
          title: 'Test annulation',
          apogeeCode: `N${tag.slice(0, 8)}`,
          cmHoursInitial: 10,
          tdHoursInitial: 10,
          tpHoursInitial: 10,
        },
      },
    },
    include: { weeks: true, promotions: { orderBy: { name: 'asc' } }, teachings: true },
  });
  yearId = year.id;
  weekId = year.weeks[0]!.id;
  promotionA = year.promotions[0]!.id;
  promotionB = year.promotions[1]!.id;
  teachingId = year.teachings[0]!.id;
  const account = await prisma.user.findUniqueOrThrow({ where: { username: teacherUser } });
  teacherId = (await prisma.teacher.create({ data: { userId: account.id, yearId } })).id;
  roomId = (
    await prisma.room.create({
      data: { name: `Salle annul ${tag}`, seatCapacity: 30, computerCapacity: 0, examCapacity: 15 },
    })
  ).id;

  asAdmin = await createTestApp(admin);
  asViewer = await createTestApp(viewer);
});

const cleanWeek = async () => {
  await prisma.generation.deleteMany({ where: { weekId } });
  await prisma.timetableEntry.deleteMany({ where: { weekId } });
  await prisma.week.updateMany({ where: { id: weekId }, data: { isCompleted: false } });
};

beforeEach(cleanWeek);

afterAll(async () => {
  await cleanWeek();
  await prisma.year.deleteMany({ where: { id: yearId } });
  await prisma.room.deleteMany({ where: { id: roomId } });
  await prisma.user.deleteMany({ where: { username: { in: [admin, viewer, teacherUser] } } });
  await asAdmin.close();
  await asViewer.close();
  await prisma.$disconnect();
});

const at = (time: string) => new Date(`1970-01-01T${time}:00Z`);

const addEntry = (data: { startTime?: Date; isLocked?: boolean; unplacedReason?: string }) =>
  prisma.timetableEntry.create({
    data: {
      weekId,
      promotionId: promotionA,
      teachingId,
      courseType: 'CM',
      durationMinutes: 90,
      weekday: data.startTime ? 'MONDAY' : null,
      ...data,
      rooms: data.startTime ? { create: { roomId } } : undefined,
      teachers: { create: { teacherId } },
    },
  });

/** L'emploi du temps de la promotion A, tel qu'on doit le retrouver après annulation. */
const timetable = () =>
  prisma.timetableEntry.findMany({
    where: { weekId, promotionId: promotionA },
    orderBy: { id: 'asc' },
    include: { rooms: true, teachers: true },
  });

/** La copie que le worker écrit : les cours remplaçables, tels que la base les rend en JSON. */
const snapshotOfReplaceableEntries = async (createdIds: () => Promise<number[]>) => {
  const rows = <T>(sql: Promise<{ row: T }[]>) => sql.then((list) => list.map(({ row }) => row));
  const entries = await rows<{ id: number }>(
    prisma.$queryRaw`SELECT to_jsonb(timetable_entries) AS row FROM timetable_entries
                      WHERE week_id = ${weekId} AND promotion_id = ${promotionA} AND NOT is_locked`,
  );
  const ids = entries.map(({ id }) => id);
  const rooms = await rows(
    prisma.$queryRaw<{ row: object }[]>`SELECT to_jsonb(l) AS row FROM timetable_entry_rooms l
                      WHERE timetable_entry_id = ANY(${ids}::int[])`,
  );
  const teachers = await rows(
    prisma.$queryRaw<{ row: object }[]>`SELECT to_jsonb(l) AS row FROM timetable_entry_teachers l
                      WHERE timetable_entry_id = ANY(${ids}::int[])`,
  );
  return async () => ({ entries, rooms, teachers, createdIds: await createdIds() });
};

const request_ = (batchId: string, status: 'PENDING' | 'RUNNING' | 'DONE', promotionId: number) =>
  prisma.generation.create({
    data: {
      weekId,
      promotionId,
      batchId,
      status,
      constraints: {},
      ...(status === 'DONE' ? { finishedAt: new Date() } : {}),
    },
  });

const cancel = (app: INestApplication<App>, batchId: string) =>
  request(app.getHttpServer()).post(`/api/generations/batches/${batchId}/cancel`);

/**
 * Un lancement dont la promotion A est terminée : le worker a gardé la copie, effacé les cours non
 * verrouillés et écrit un nouveau cours. La promotion B est encore en calcul.
 */
const generationWrittenForA = async () => {
  const placed = await addEntry({ startTime: at('08:00') });
  const waiting = await addEntry({ unplacedReason: 'Aucune salle libre' });
  const locked = await addEntry({ startTime: at('14:00'), isLocked: true });
  const before = await timetable();

  let createdId = 0;
  const buildSnapshot = await snapshotOfReplaceableEntries(() => Promise.resolve([createdId]));
  await prisma.timetableEntry.deleteMany({ where: { id: { in: [placed.id, waiting.id] } } });
  createdId = (await addEntry({ startTime: at('10:00') })).id;

  const batchId = randomUUID();
  const done = await request_(batchId, 'DONE', promotionA);
  await prisma.generation.update({
    where: { id: done.id },
    data: { snapshot: await buildSnapshot() },
  });
  await request_(batchId, 'RUNNING', promotionB);
  return { batchId, before, createdId, lockedId: locked.id };
};

describe('Annuler un lancement de génération', () => {
  it('arrête les demandes et remet l’emploi du temps exactement comme avant', async () => {
    const { batchId, before, createdId } = await generationWrittenForA();

    const res = await cancel(asAdmin, batchId).expect(200);

    expect(bodyOf<Generation[]>(res).map((g) => g.status)).toEqual(['CANCELLED', 'CANCELLED']);
    const after = await timetable();
    // Mêmes cours, mêmes identifiants, horaires, motifs, salles et enseignants
    expect(after).toEqual(before);
    expect(after.some(({ id }) => id === createdId)).toBe(false);
  });

  it('ne touche pas à un cours ajouté à la main après l’écriture', async () => {
    const { batchId, before } = await generationWrittenForA();
    const manual = await addEntry({ startTime: at('16:00') });

    await cancel(asAdmin, batchId).expect(200);

    const ids = (await timetable()).map(({ id }) => id);
    expect(ids).toEqual([...before.map(({ id }) => id), manual.id].sort((a, b) => a - b));
  });

  it('annule les demandes en attente et en cours qui n’ont encore rien écrit', async () => {
    const batchId = randomUUID();
    await request_(batchId, 'RUNNING', promotionA);
    await request_(batchId, 'PENDING', promotionB);

    const res = await cancel(asAdmin, batchId).expect(200);

    expect(bodyOf<Generation[]>(res).map((g) => g.status)).toEqual(['CANCELLED', 'CANCELLED']);
    expect(await timetable()).toEqual([]);
  });

  it('refuse quand tout est terminé, et ne défait alors rien', async () => {
    const { batchId } = await generationWrittenForA();
    await prisma.generation.updateMany({ where: { batchId }, data: { status: 'DONE' } });
    const written = await timetable();

    const res = await cancel(asAdmin, batchId).expect(409);

    expect(bodyOf<ApiError>(res).message).toBe(GENERATION_NOTHING_TO_CANCEL_MESSAGE);
    expect(await timetable()).toEqual(written);
  });

  it('refuse sur une semaine marquée réalisée, sans rien changer', async () => {
    const { batchId } = await generationWrittenForA();
    await prisma.week.update({ where: { id: weekId }, data: { isCompleted: true } });
    const written = await timetable();

    await cancel(asAdmin, batchId).expect(409);

    expect(await timetable()).toEqual(written);
    expect(await prisma.generation.count({ where: { batchId, status: 'CANCELLED' } })).toBe(0);
  });

  it('refuse sans les droits, un identifiant invalide ou inconnu', async () => {
    await cancel(asViewer, randomUUID()).expect(403);
    await cancel(asAdmin, 'pas-un-uuid').expect(400);
    await cancel(asAdmin, randomUUID()).expect(404);
  });

  it('garde le lancement envoyé avec la demande, et en crée un sinon', async () => {
    const batchId = randomUUID();
    const create = (body: object) =>
      request(asAdmin.getHttpServer())
        .post('/api/generations')
        .send({ weekId, promotionId: promotionA, ...body })
        .expect(202);

    expect(bodyOf<Generation>(await create({ batchId })).batchId).toBe(batchId);
    expect(bodyOf<Generation>(await create({})).batchId).toMatch(/^[0-9a-f-]{36}$/);
  });
});
