import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Holiday, Week } from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Jours fériés, vacances et datation des semaines de cours. Les sources officielles sont coupées
 * (`fetch` échoue) : la synchronisation retombe sur les jours fériés et vacances calculés, ce qui rend les dates
 * attendues stables, sans réseau.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `test-admin-${tag}`;
const viewer = `test-viewer-${tag}`;

let asAdmin: INestApplication<App>;
let asViewer: INestApplication<App>;
let yearId: number;

const weekStarts = async (): Promise<Array<string | null>> => {
  const res = await request(asAdmin.getHttpServer())
    .post(`/api/years/${yearId}/recalculate-weeks`)
    .expect(201);
  return bodyOf<Week[]>(res).map((week) => week.startDate ?? null);
};

beforeAll(async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('hors ligne')));
  for (const [username, role, acronym] of [
    [admin, 'ADMIN', 'H1'],
    [viewer, 'VIEWER', 'H2'],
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
  // Rentrée le lundi 13 octobre 2025 : les vacances de la Toussaint (18 octobre - 2 novembre)
  // couvrent les deux semaines suivantes.
  const year = await prisma.year.create({
    data: {
      name: `2025-2026 ${tag}`,
      periodicity: 'SEMESTER',
      startDate: new Date('2025-10-13T00:00:00.000Z'),
      weeks: {
        create: [1, 2, 3, 4].map((number) => ({ number, name: `S${number}` })),
      },
    },
  });
  yearId = year.id;
  asAdmin = await createTestApp(admin);
  asViewer = await createTestApp(viewer);
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await prisma.year.deleteMany({ where: { id: yearId } });
  await prisma.user.deleteMany({ where: { username: { in: [admin, viewer] } } });
  await asAdmin.close();
  await asViewer.close();
  await prisma.$disconnect();
});

describe('Synchroniser les jours fériés et les vacances', () => {
  it('retombe sur les jours fériés et vacances calculés sans réseau, et date les semaines', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post(`/api/years/${yearId}/holidays/sync`)
      .send({ zone: 'Zone B' })
      .expect(201);
    const body = bodyOf<{ message: string; count: number; holidays: Holiday[] }>(res);

    // 11 jours fériés de septembre 2025 à août 2026, et 5 périodes de vacances
    expect(body.message).toBe(
      'Synchronisation réussie (16 jours fériés et vacances pour la Zone B pris en compte).',
    );
    expect(body.count).toBe(16);
    expect(body.holidays.filter((holiday) => !holiday.isVacation)).toHaveLength(11);
    expect(body.holidays).toContainEqual(
      expect.objectContaining({
        name: 'Vacances de la Toussaint',
        startDate: '2025-10-18',
        endDate: '2025-11-02',
        isVacation: true,
        isActive: true,
      }),
    );
    expect(body.holidays).toContainEqual(
      expect.objectContaining({
        name: "Vacances d'Hiver (Zone B)",
        startDate: '2026-02-14',
        endDate: '2026-03-01',
      }),
    );
    expect(body.holidays).toContainEqual(
      expect.objectContaining({
        name: 'Lundi de Pâques',
        startDate: '2026-04-06',
        endDate: '2026-04-06',
        isVacation: false,
      }),
    );
    // Triés par date de début
    const starts = body.holidays.map((holiday) => holiday.startDate);
    expect(starts).toEqual([...starts].sort());

    const year = await prisma.year.findUniqueOrThrow({ where: { id: yearId } });
    expect(year.schoolZone).toBe('Zone B');
    expect(await weekStarts()).toEqual(['2025-10-13', '2025-11-03', '2025-11-10', '2025-11-17']);
  });

  it('remplace les vacances et garde les jours fériés à une nouvelle synchronisation', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post(`/api/years/${yearId}/holidays/sync`)
      .send({})
      .expect(201);
    const body = bodyOf<{ count: number; holidays: Holiday[] }>(res);
    expect(body.count).toBe(16);
    // Zone de l'année, enregistrée à la synchronisation précédente
    expect(body.holidays.map((holiday) => holiday.name)).toContain("Vacances d'Hiver (Zone B)");
  });

  it('refuse un compte qui n’est pas administrateur', async () => {
    await request(asViewer.getHttpServer())
      .post(`/api/years/${yearId}/holidays/sync`)
      .send({})
      .expect(403);
  });
});

describe('Saisir un jour férié ou des vacances à la main', () => {
  let vacationId: number;

  it('redate les semaines quand on ajoute des vacances actives', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post(`/api/years/${yearId}/holidays`)
      .send({
        name: 'Fermeture',
        startDate: '2025-11-03',
        endDate: '2025-11-07',
        isVacation: true,
      })
      .expect(201);
    const holiday = bodyOf<Holiday>(res);
    vacationId = holiday.id;
    expect(holiday).toMatchObject({
      yearId,
      name: 'Fermeture',
      startDate: '2025-11-03',
      endDate: '2025-11-07',
      isVacation: true,
      isActive: true,
    });
    const weeks = await prisma.week.findMany({ where: { yearId }, orderBy: { number: 'asc' } });
    expect(weeks.map((week) => week.startDate?.toISOString().slice(0, 10))).toEqual([
      '2025-10-13',
      '2025-11-10',
      '2025-11-17',
      '2025-11-24',
    ]);
    // Une semaine de cours va du lundi au samedi
    expect(weeks[0]?.endDate?.toISOString().slice(0, 10)).toBe('2025-10-18');
  });

  it('ne modifie que les champs envoyés, et redate les semaines', async () => {
    const res = await request(asAdmin.getHttpServer())
      .patch(`/api/holidays/${vacationId}`)
      .send({ isActive: false })
      .expect(200);
    expect(bodyOf<Holiday>(res)).toMatchObject({
      name: 'Fermeture',
      startDate: '2025-11-03',
      isVacation: true,
      isActive: false,
    });
    expect(await weekStarts()).toEqual(['2025-10-13', '2025-11-03', '2025-11-10', '2025-11-17']);
  });

  it('supprime une période', async () => {
    await request(asAdmin.getHttpServer()).delete(`/api/holidays/${vacationId}`).expect(200);
    const res = await request(asViewer.getHttpServer())
      .get(`/api/years/${yearId}/holidays`)
      .expect(200);
    expect(bodyOf<Holiday[]>(res).map((holiday) => holiday.id)).not.toContain(vacationId);
  });

  it('renvoie 404 pour une année inconnue', async () => {
    await request(asViewer.getHttpServer()).get('/api/years/999999/holidays').expect(404);
  });
});
