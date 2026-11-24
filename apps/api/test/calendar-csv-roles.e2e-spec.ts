import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

/**
 * Import du prévisionnel en CSV : il remplace les créneaux des semaines du fichier, il est donc
 * réservé à l'administrateur. Une année à part, pour que la semaine créée par l'import ne change
 * pas les autres tests du calendrier.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `csv-admin-${tag}`;
const viewer = `csv-viewer-${tag}`;
const SEMAINE = 30;

let asAdmin: INestApplication<App>;
let asViewer: INestApplication<App>;

/** 0 tant que l'année n'existe pas : le nettoyage ne touche alors aucune ligne. */
let yearId = 0;

/** Colonnes : nom, prénom, (ignorée), année, semaine, matière, h. CM, h. TD, h. TP, groupe. */
const csv = [
  'nom;prenom;statut;annee;semaine;matiere;hcours;htd;htp;groupe',
  `Dupont;Jean;;1;${SEMAINE};R1.01 Initiation;2;0;0;0`,
].join('\n');

const importer = (app: INestApplication<App>, id: number | string) =>
  request(app.getHttpServer())
    .post(`/api/years/${id}/slots/csv`)
    .attach('file', Buffer.from(csv, 'utf-8'), 'previsionnel.csv');

const slotsDeLaSemaine = () => prisma.slot.count({ where: { week: { yearId, number: SEMAINE } } });

beforeAll(async () => {
  for (const [username, role, acronym] of [
    [admin, 'ADMIN', 'I1'],
    [viewer, 'VIEWER', 'I2'],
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
      name: `Import CSV ${tag}`,
      periodicity: 'SEMESTER',
      promotions: { create: { name: `BUT1 ${tag}` } },
      teachings: {
        create: {
          title: 'R1.01 Initiation',
          apogeeCode: `I${tag.slice(0, 8)}`,
          cmHoursInitial: 10,
          tdHoursInitial: 0,
          tpHoursInitial: 0,
        },
      },
    },
  });
  yearId = year.id;

  asAdmin = await createTestApp(admin);
  asViewer = await createTestApp(viewer);
});

afterAll(async () => {
  await prisma.slot.deleteMany({ where: { week: { yearId } } });
  await prisma.year.deleteMany({ where: { id: yearId } });
  await prisma.user.deleteMany({ where: { username: { in: [admin, viewer] } } });
  await asAdmin.close();
  await asViewer.close();
  await prisma.$disconnect();
});

describe('Importer le prévisionnel en CSV', () => {
  it('refuse un compte « Consultation », sans rien écrire', async () => {
    await importer(asViewer, yearId).expect(403);

    expect(await prisma.week.count({ where: { yearId, number: SEMAINE } })).toBe(0);
    expect(await slotsDeLaSemaine()).toBe(0);
  });

  it('refuse un identifiant d’année qui n’est pas un nombre', async () => {
    await importer(asAdmin, 'abc').expect(400);
  });

  it('importe le fichier pour un administrateur', async () => {
    const res = await importer(asAdmin, yearId).expect(201);

    expect(res.body).toMatchObject({ success: true, importedCount: 1, weeksImpacted: 1 });
    expect(await slotsDeLaSemaine()).toBe(1);
  });
});
