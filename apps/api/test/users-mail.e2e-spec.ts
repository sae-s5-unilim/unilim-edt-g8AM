import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { User } from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, MailboxDeTest, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Mot de passe provisoire : sa production, son envoi par mail, et le fait qu'il ne serve
 * qu'une fois. Aucun serveur SMTP n'est nécessaire — les mails sont collectés en mémoire.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `mail-admin-${tag}`;
const viewer = `mail-viewer-${tag}`;
const nouveau = `mail-nouveau-${tag}`;

const boite = new MailboxDeTest();
let asAdmin: INestApplication<App>;
let asViewer: INestApplication<App>;
let sansSession: INestApplication<App>;
/** 0 tant que le compte n'existe pas : un `where` sur `undefined` viderait la table. */
let nouveauId = 0;

beforeAll(async () => {
  for (const [username, role, acronym] of [
    [admin, 'ADMIN', 'M1'],
    [viewer, 'VIEWER', 'M2'],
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
  asAdmin = await createTestApp(admin, [], boite);
  asViewer = await createTestApp(viewer, [], boite);
  sansSession = await createTestApp(undefined, [], boite);
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { username: { in: [admin, viewer, nouveau] } } });
  await asAdmin.close();
  await asViewer.close();
  await sansSession.close();
  await prisma.$disconnect();
});

beforeEach(() => {
  boite.clear();
});

describe('Création d’un compte', () => {
  it('envoie le mot de passe provisoire à la bonne adresse', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post('/api/users')
      .send({
        username: nouveau,
        email: `${nouveau}@example.com`,
        firstName: 'Camille',
        lastName: tag,
        acronym: `M3${tag.slice(0, 1)}`,
        role: 'VIEWER',
      })
      .expect(201);

    nouveauId = bodyOf<User>(res).id;

    const mail = boite.dernierPour(`${nouveau}@example.com`);
    expect(mail).toBeDefined();
    expect(mail?.text).toContain('Camille');
    expect(mail?.text).toContain(nouveau);
  });

  it('n’expose jamais le mot de passe dans la réponse de l’API', async () => {
    const res = await request(asAdmin.getHttpServer()).get(`/api/users/${nouveauId}`).expect(200);
    // `hasPassword` est attendu ; seules les empreintes ne doivent jamais apparaître.
    expect(res.body).not.toHaveProperty('passwordHash');
    expect(res.body).not.toHaveProperty('temporaryPasswordHash');
    expect(JSON.stringify(res.body)).not.toMatch(/hash/i);
  });

  it('pose un mot de passe qui permet de se connecter une fois, puis plus', async () => {
    // On relit le mot de passe dans le mail envoyé : le test ne le connaît jamais autrement.
    await request(asAdmin.getHttpServer())
      .post(`/api/users/${nouveauId}/reset-password`)
      .expect(201);
    const motDePasse = motDePasseDuMail(`${nouveau}@example.com`);

    await request(sansSession.getHttpServer())
      .post('/api/auth/login')
      .send({ username: nouveau, password: motDePasse })
      .expect(200);

    // Il devient inutilisable dès que la personne choisit le sien.
    await prisma.user.update({
      where: { id: nouveauId },
      data: { temporaryPasswordHash: null },
    });
    await request(sansSession.getHttpServer())
      .post('/api/auth/login')
      .send({ username: nouveau, password: motDePasse })
      .expect(401);
  });
});

describe('Réinitialisation d’un mot de passe', () => {
  it('envoie un nouveau mot de passe, différent du précédent', async () => {
    await request(asAdmin.getHttpServer())
      .post(`/api/users/${nouveauId}/reset-password`)
      .expect(201);
    const premier = motDePasseDuMail(`${nouveau}@example.com`);

    boite.clear();
    await request(asAdmin.getHttpServer())
      .post(`/api/users/${nouveauId}/reset-password`)
      .expect(201);
    const second = motDePasseDuMail(`${nouveau}@example.com`);

    expect(second).not.toBe(premier);
  });

  it('efface le mot de passe personnel, sinon l’ancien continuerait de marcher', async () => {
    await prisma.user.update({
      where: { id: nouveauId },
      data: { passwordHash: 'scrypt$peu-importe$peu-importe' },
    });

    await request(asAdmin.getHttpServer())
      .post(`/api/users/${nouveauId}/reset-password`)
      .expect(201);

    const apres = await prisma.user.findUniqueOrThrow({ where: { id: nouveauId } });
    expect(apres.passwordHash).toBeNull();
    expect(apres.temporaryPasswordHash).not.toBeNull();
  });

  it('refuse un utilisateur qui n’est pas administrateur', async () => {
    await request(asViewer.getHttpServer())
      .post(`/api/users/${nouveauId}/reset-password`)
      .expect(403);
    expect(boite.mails).toHaveLength(0);
  });

  it('répond 404 pour un compte inconnu', async () => {
    await request(asAdmin.getHttpServer()).post('/api/users/999999999/reset-password').expect(404);
  });
});

/** Relit le mot de passe provisoire dans le dernier mail envoyé à cette adresse. */
function motDePasseDuMail(to: string): string {
  const mail = boite.dernierPour(to);
  expect(mail).toBeDefined();
  const trouve = /Mot de passe provisoire : (\S+)/.exec(mail?.text ?? '');
  expect(trouve).not.toBeNull();
  return trouve![1]!;
}
