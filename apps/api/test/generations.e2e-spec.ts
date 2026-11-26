import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  defaultGenerationConstraints,
  type ApiError,
  type Generation,
  type GenerationConstraint,
} from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Demandes de génération : l'API dépose un ticket et répond tout de suite. Le travail du
 * worker lui-même est testé dans solver/tests.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `gen-admin-${tag}`;
const viewer = `gen-viewer-${tag}`;

let asAdmin: INestApplication<App>;
let asViewer: INestApplication<App>;
/** Une année complète, sa semaine et sa promotion, plus une seconde année pour l'incohérence. */
/**
 * Les identifiants valent 0 tant que les données du test n'existent pas : si la préparation
 * échoue, le nettoyage ne correspond à aucune ligne. Laissés indéfinis, Prisma les ignorerait
 * dans un `where` et la suppression porterait sur toute la table.
 */
let weekId = 0;
let promotionId = 0;
let otherPromotionId = 0;
const yearIds: number[] = [];

beforeAll(async () => {
  for (const [username, role, acronym] of [
    [admin, 'ADMIN', 'G1'],
    [viewer, 'VIEWER', 'G2'],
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
      name: `Génération ${tag}`,
      periodicity: 'SEMESTER',
      weeks: { create: { name: 'S01', number: 1 } },
      promotions: { create: { name: `BUT1 ${tag}` } },
    },
    include: { weeks: true, promotions: true },
  });
  yearIds.push(year.id);
  weekId = year.weeks[0]!.id;
  promotionId = year.promotions[0]!.id;

  const otherYear = await prisma.year.create({
    data: {
      name: `Autre année ${tag}`,
      periodicity: 'SEMESTER',
      promotions: { create: { name: `BUT2 ${tag}` } },
    },
    include: { promotions: true },
  });
  yearIds.push(otherYear.id);
  otherPromotionId = otherYear.promotions[0]!.id;

  asAdmin = await createTestApp(admin);
  asViewer = await createTestApp(viewer);
});

afterAll(async () => {
  await prisma.generation.deleteMany({ where: { weekId } });
  await prisma.year.deleteMany({ where: { id: { in: yearIds } } });
  await prisma.user.deleteMany({ where: { username: { in: [admin, viewer] } } });
  await asAdmin.close();
  await asViewer.close();
  await prisma.$disconnect();
});

describe('Contraintes proposées', () => {
  it('sont lisibles par un utilisateur connecté', async () => {
    const res = await request(asViewer.getHttpServer())
      .get('/api/generation/constraints')
      .expect(200);
    const constraints = bodyOf<GenerationConstraint[]>(res);
    expect(constraints.length).toBeGreaterThan(0);
    expect(constraints.map((c) => c.id)).toContain('USE_CONSTRAINT_INDISPO_TEACHERS');
    // Chaque contrainte s'affiche : un nom, une explication, une valeur par défaut.
    for (const constraint of constraints) {
      expect(constraint.name).not.toHaveLength(0);
      expect(constraint.description).not.toHaveLength(0);
      expect(typeof constraint.enabled).toBe('boolean');
    }
  });
});

describe('Demander une génération', () => {
  it('refuse un utilisateur sans droits', async () => {
    await request(asViewer.getHttpServer())
      .post('/api/generations')
      .send({ weekId, promotionId })
      .expect(403);
  });

  it('refuse une promotion qui n’est pas de l’année de la semaine', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post('/api/generations')
      .send({ weekId, promotionId: otherPromotionId })
      .expect(422);
    expect(bodyOf<ApiError>(res).message).toContain('même année');
  });

  it('dépose un ticket en attente, avec les contraintes par défaut', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post('/api/generations')
      .send({ weekId, promotionId })
      .expect(202);

    const generation = bodyOf<Generation>(res);
    expect(generation.status).toBe('PENDING');
    expect(generation.weekId).toBe(weekId);
    expect(generation.promotionId).toBe(promotionId);
    expect(generation.fromScratch).toBe(true);
    expect(generation.constraints.USE_CONSTRAINT_INDISPO_TEACHERS).toBe(true);
    // Sans réglage numérique, chaque réglage prend sa valeur par défaut
    expect(generation.parameters).toEqual({ cmMaxHoursPerDay: 6, maxToleratedGapMinutes: 0 });
    // Rien n'est résolu au moment de la réponse.
    expect(generation.startedAt).toBeNull();
    expect(generation.placedCount).toBeNull();
    expect(generation.errors).toBeNull();
  });

  it('remplace une demande que personne n’a prise', async () => {
    // Sans worker en marche, une demande reste en attente : elle ne doit pas interdire
    // d'en relancer une, sinon plus rien n'est possible sur cette semaine.
    const enAttente = await prisma.generation.findFirstOrThrow({
      where: { weekId, promotionId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
    });

    const res = await request(asAdmin.getHttpServer())
      .post('/api/generations')
      .send({ weekId, promotionId })
      .expect(202);
    expect(bodyOf<Generation>(res).status).toBe('PENDING');

    const remplacee = await prisma.generation.findUniqueOrThrow({ where: { id: enAttente.id } });
    expect(remplacee.status).toBe('FAILED');
    expect(remplacee.failureReason).toContain('remplacée');
  });

  it('refuse une demande quand une génération tourne vraiment', async () => {
    const enCours = await prisma.generation.create({
      data: { weekId, promotionId, constraints: {}, status: 'RUNNING', startedAt: new Date() },
    });

    const res = await request(asAdmin.getHttpServer())
      .post('/api/generations')
      .send({ weekId, promotionId })
      .expect(409);
    expect(bodyOf<ApiError>(res).message).toContain('en cours');

    await prisma.generation.update({
      where: { id: enCours.id },
      data: { status: 'DONE', finishedAt: new Date(), placedCount: 0 },
    });
  });

  it('accepte une nouvelle demande une fois la précédente terminée', async () => {
    await prisma.generation.updateMany({
      where: { weekId, promotionId },
      data: { status: 'DONE', finishedAt: new Date(), placedCount: 0 },
    });
    const res = await request(asAdmin.getHttpServer())
      .post('/api/generations')
      .send({ weekId, promotionId, fromScratch: false })
      .expect(202);
    expect(bodyOf<Generation>(res).fromScratch).toBe(false);
  });

  it('enregistre le nombre d’heures de CM par jour choisi, et refuse une valeur invalide', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post('/api/generations')
      .send({ weekId, promotionId, parameters: { cmMaxHoursPerDay: 4.5 } })
      .expect(202);
    expect(bodyOf<Generation>(res).parameters).toEqual({
      cmMaxHoursPerDay: 4.5,
      maxToleratedGapMinutes: 0,
    });

    // Relu en base : le worker le lira tel quel
    const row = await prisma.generation.findUniqueOrThrow({
      where: { id: bodyOf<Generation>(res).id },
    });
    expect(row.parameters).toEqual({ cmMaxHoursPerDay: 4.5, maxToleratedGapMinutes: 0 });

    for (const cmMaxHoursPerDay of [0, 0.25, 12, '6']) {
      await request(asAdmin.getHttpServer())
        .post('/api/generations')
        .send({ weekId, promotionId, parameters: { cmMaxHoursPerDay } })
        .expect(400);
    }
  });

  it('refuse des contraintes inconnues', async () => {
    await request(asAdmin.getHttpServer())
      .post('/api/generations')
      .send({ weekId, promotionId, constraints: { PAS_UNE_CONTRAINTE: true } })
      .expect(400);
  });
});

describe('Suivre une génération', () => {
  it('renvoie son état, et 404 pour une demande inconnue', async () => {
    const created = await prisma.generation.findFirstOrThrow({
      where: { weekId, promotionId },
      orderBy: { createdAt: 'desc' },
    });

    const res = await request(asViewer.getHttpServer())
      .get(`/api/generations/${created.id}`)
      .expect(200);
    expect(bodyOf<Generation>(res).id).toBe(created.id);

    await request(asViewer.getHttpServer()).get('/api/generations/999999999').expect(404);
  });

  it('liste l’historique d’une semaine, le plus récent en premier', async () => {
    const res = await request(asViewer.getHttpServer())
      .get(`/api/generations?weekId=${weekId}`)
      .expect(200);
    const history = bodyOf<Generation[]>(res);
    expect(history.length).toBeGreaterThanOrEqual(2);
    const dates = history.map((generation) => generation.createdAt);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it('lit encore une demande dont les contraintes sont incomplètes', async () => {
    // Une demande enregistrée avant l'ajout d'une contrainte n'a pas toutes les clés. Elle ne
    // doit pas faire tomber l'historique entier : les valeurs manquantes sont complétées.
    const partielle = await prisma.generation.create({
      data: {
        weekId,
        promotionId,
        constraints: { USE_CONSTRAINT_SATURDAY: true },
        status: 'DONE',
        finishedAt: new Date(),
      },
    });

    const res = await request(asViewer.getHttpServer())
      .get(`/api/generations?weekId=${weekId}`)
      .expect(200);

    const relue = bodyOf<Generation[]>(res).find((generation) => generation.id === partielle.id);
    expect(relue?.constraints.USE_CONSTRAINT_SATURDAY).toBe(true);
    // Les autres reprennent leur valeur par défaut plutôt que de manquer.
    expect(Object.keys(relue?.constraints ?? {})).toEqual(
      Object.keys(defaultGenerationConstraints()),
    );
  });
});
