import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { ApiError, AuthenticatedUser } from '@unilim-edt/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { hashPassword } from '../src/modules/auth/password';
import { createTestApp, unique } from './helpers';

const bodyOf = <T>(res: { body: unknown }): T => res.body as T;

/**
 * Connexion par identifiant et mot de passe.
 *
 * Deux comptes : l'un dispensé du mot de passe personnel (comme admin, reader et extended),
 * l'autre qui doit en choisir un à sa première connexion, comme un enseignant.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const serviceAccount = 'admin';
const teacherAccount = `auth-prof-${tag}`;
const teacherPassword = `${teacherAccount}123`;
const lockedAccount = `auth-lock-${tag}`;
const lockedAccountPassword = `${lockedAccount}123`;

/** Aucune session, aucun DEV_USER : c'est la connexion qui décide. */
let app: INestApplication<App>;
/** Le compte de service existait déjà (base seedée) ou a été créé pour ce test. */
let serviceAccountPasswordWasSet = false;
let serviceAccountWasCreated = false;

beforeAll(async () => {
  await prisma.user.create({
    data: {
      username: teacherAccount,
      email: `${teacherAccount}@example.com`,
      firstName: 'Test',
      lastName: tag,
      acronym: `A${tag.slice(0, 2)}`,
      role: 'VIEWER',
      temporaryPasswordHash: await hashPassword(teacherPassword),
    },
  });
  await prisma.user.create({
    data: {
      username: lockedAccount,
      email: `${lockedAccount}@example.com`,
      firstName: 'Test',
      lastName: tag,
      acronym: `L${tag.slice(0, 2)}`,
      role: 'VIEWER',
      temporaryPasswordHash: await hashPassword(lockedAccountPassword),
    },
  });

  // Le compte de service vient du jeu de démo, qui n'est pas chargé sur le serveur
  // d'intégration : on le crée au besoin, et on remet la base dans son état à la fin.
  const admin = await prisma.user.findUnique({ where: { username: serviceAccount } });
  if (admin === null) {
    await prisma.user.create({
      data: {
        username: serviceAccount,
        email: `${serviceAccount}@example.com`,
        firstName: 'Administrateur',
        lastName: 'Test',
        acronym: `Z${tag.slice(0, 2)}`,
        role: 'ADMIN',
        temporaryPasswordHash: await hashPassword('admin123'),
      },
    });
    serviceAccountWasCreated = true;
  } else if (admin.temporaryPasswordHash === null && admin.passwordHash === null) {
    await prisma.user.update({
      where: { username: serviceAccount },
      data: { temporaryPasswordHash: await hashPassword('admin123') },
    });
    serviceAccountPasswordWasSet = true;
  }

  app = await createTestApp(undefined);
});

afterAll(async () => {
  if (serviceAccountWasCreated) {
    await prisma.user.deleteMany({ where: { username: serviceAccount } });
  } else if (serviceAccountPasswordWasSet) {
    await prisma.user.update({
      where: { username: serviceAccount },
      data: { temporaryPasswordHash: null },
    });
  }
  await prisma.user.deleteMany({ where: { username: teacherAccount } });
  await prisma.user.deleteMany({ where: { username: lockedAccount } });
  await app.close();
  await prisma.$disconnect();
});

const login = (username: string, password: string) =>
  request(app.getHttpServer()).post('/api/auth/login').send({ username, password });

describe('Se connecter', () => {
  it('refuse un accès sans session quand aucun utilisateur de développement n’est désigné', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });

  it('accepte admin / admin123 et dépose un cookie de session', async () => {
    const res = await login('admin', 'admin123').expect(200);

    const user = bodyOf<AuthenticatedUser>(res);
    expect(user.username).toBe('admin');
    expect(user.role).toBe('ADMIN');
    // Compte de service : pas d'étape de mot de passe personnel.
    expect(user.mustChoosePassword).toBe(false);

    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((cookie) => cookie.startsWith('edt_session='))).toBe(true);
    // Le cookie n'est pas lisible en JavaScript et ne part pas depuis un autre site.
    expect(cookies[0]).toContain('HttpOnly');
    expect(cookies[0]).toContain('SameSite=Lax');
  });

  it('refuse un mot de passe faux, sans dire si le compte existe', async () => {
    const wrongPassword = await login('admin', 'pas-le-bon').expect(401);
    const unknownUser = await login(`inconnu-${tag}`, 'peu importe').expect(401);
    expect(bodyOf<ApiError>(wrongPassword).message).toBe(bodyOf<ApiError>(unknownUser).message);
  });

  it('bloque la connexion après cinq tentatives échouées', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await login(lockedAccount, 'pas-le-bon').expect(401);
    }

    const locked = await login(lockedAccount, lockedAccountPassword).expect(401);
    expect(bodyOf<ApiError>(locked).message).toMatch(
      /^Vous avez atteint le nombre d'essais maximum\. Veuillez réessayer dans \d+ minutes\.$/u,
    );
  });

  it('donne accès aux routes une fois connecté, puis plus rien après déconnexion', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' })
      .expect(200);

    const me = await agent.get('/api/auth/me').expect(200);
    expect(bodyOf<AuthenticatedUser>(me).username).toBe('admin');

    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
  });

  it('refuse un cookie de session trafiqué', async () => {
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', 'edt_session=1.9999999999999.signature-inventee')
      .expect(401);
  });
});

describe('Mot de passe personnel', () => {
  it('est réclamé à la première connexion d’un compte ordinaire', async () => {
    const res = await login(teacherAccount, teacherPassword).expect(200);
    expect(bodyOf<AuthenticatedUser>(res).mustChoosePassword).toBe(true);
  });

  it('remplace le mot de passe provisoire, qui cesse alors de fonctionner', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ username: teacherAccount, password: teacherPassword })
      .expect(200);

    await agent
      .post('/api/auth/personal-password')
      .send({ password: 'un-mot-de-passe-choisi', confirmation: 'un-mot-de-passe-choisi' })
      .expect(204);

    const me = await agent.get('/api/auth/me').expect(200);
    expect(bodyOf<AuthenticatedUser>(me).mustChoosePassword).toBe(false);

    await login(teacherAccount, teacherPassword).expect(401);
    await login(teacherAccount, 'un-mot-de-passe-choisi').expect(200);
  });

  it('refuse un mot de passe trop court ou mal confirmé', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ username: teacherAccount, password: 'un-mot-de-passe-choisi' })
      .expect(200);

    await agent
      .post('/api/auth/personal-password')
      .send({ password: 'court', confirmation: 'court' })
      .expect(400);
    await agent
      .post('/api/auth/personal-password')
      .send({ password: 'assez-long-celui-ci', confirmation: 'pas-le-meme' })
      .expect(400);
  });

  it('permet de changer son mot de passe depuis son profil', async () => {
    const agent = request.agent(app.getHttpServer());
    const otherAgent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ username: teacherAccount, password: 'un-mot-de-passe-choisi' })
      .expect(200);
    await otherAgent
      .post('/api/auth/login')
      .send({ username: teacherAccount, password: 'un-mot-de-passe-choisi' })
      .expect(200);

    await agent
      .post('/api/auth/change-password')
      .send({
        currentPassword: 'mauvais-mot-de-passe',
        password: 'un-nouveau-mot-de-passe',
        confirmation: 'un-nouveau-mot-de-passe',
      })
      .expect(401);

    await agent
      .post('/api/auth/change-password')
      .send({
        currentPassword: 'un-mot-de-passe-choisi',
        password: 'un-nouveau-mot-de-passe',
        confirmation: 'un-nouveau-mot-de-passe',
      })
      .expect(204);

    await agent.get('/api/auth/me').expect(200);
    await otherAgent.get('/api/auth/me').expect(401);
    await login(teacherAccount, 'un-mot-de-passe-choisi').expect(401);
    await login(teacherAccount, 'un-nouveau-mot-de-passe').expect(200);
  });
});
