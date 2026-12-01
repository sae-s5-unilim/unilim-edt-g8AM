import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `users-admin-${tag}`;
const targetAdmin = `users-target-${tag}`;
const viewer = `users-viewer-${tag}`;

let adminId: number;
let targetAdminId: number;
let viewerId: number;
let yearId = 0;
let asAdmin: INestApplication<App>;
let asViewer: INestApplication<App>;
let anonymous: INestApplication<App>;

beforeAll(async () => {
  const users = await Promise.all(
    (
      [
        [admin, 'ADMIN', 'A1'],
        [targetAdmin, 'ADMIN', 'A2'],
        [viewer, 'VIEWER', 'V1'],
      ] as const
    ).map(([username, role, acronym]) =>
      prisma.user.create({
        data: {
          username,
          email: `${username}@example.com`,
          firstName: 'Test',
          lastName: tag,
          acronym,
          role,
        },
      }),
    ),
  );

  const adminUser = users[0];
  const targetUser = users[1];
  const viewerUser = users[2];
  if (adminUser === undefined || targetUser === undefined || viewerUser === undefined) {
    throw new Error('Les comptes de test n’ont pas été créés');
  }
  // Le second administrateur enseigne aussi : il a une fiche enseignant dans une année
  const year = await prisma.year.create({
    data: { name: `Utilisateurs ${tag}`, periodicity: 'SEMESTER' },
  });
  yearId = year.id;
  await prisma.teacher.create({ data: { userId: targetUser.id, yearId: year.id } });
  adminId = adminUser.id;
  targetAdminId = targetUser.id;
  viewerId = viewerUser.id;
  asAdmin = await createTestApp(admin);
  asViewer = await createTestApp(viewer);
  anonymous = await createTestApp(undefined);
});

afterAll(async () => {
  await anonymous?.close();
  await asViewer?.close();
  await asAdmin?.close();
  await prisma.year.deleteMany({ where: { id: yearId } });
  await prisma.user.deleteMany({ where: { username: { in: [admin, targetAdmin, viewer] } } });
  await prisma.$disconnect();
});

describe('Administration des utilisateurs', () => {
  // Vérifie qu’une route d’administration est inaccessible sans session.
  it('refuse l’accès à une route protégée sans être connecté', async () => {
    await request(anonymous.getHttpServer()).get('/api/users').expect(401);
  });

  // Vérifie que le rôle VIEWER ne peut pas administrer les utilisateurs.
  it('refuse l’administration à un utilisateur sans le rôle ADMIN', async () => {
    await request(asViewer.getHttpServer()).get('/api/users').expect(403);
  });

  // Vérifie que `hasPassword` suit le mot de passe définitif, sans que son empreinte ne fuite.
  it('indique si le mot de passe définitif est posé', async () => {
    const before = await request(asAdmin.getHttpServer()).get(`/api/users/${viewerId}`).expect(200);
    expect(before.body).toMatchObject({ id: viewerId, hasPassword: false });
    expect(before.body).not.toHaveProperty('passwordHash');

    await request(asViewer.getHttpServer())
      .post('/api/auth/personal-password')
      .send({ password: 'un-mot-de-passe-choisi', confirmation: 'un-mot-de-passe-choisi' })
      .expect(204);

    const list = await request(asAdmin.getHttpServer()).get('/api/users').expect(200);
    const rows = list.body as Array<{ id: number }>;
    const after = rows.find((u) => u.id === viewerId);
    expect(after).toMatchObject({ hasPassword: true });
    expect(after).not.toHaveProperty('passwordHash');
  });

  // Vérifie `isTeacher` : il suit la fiche enseignant, pas le rôle (un administrateur peut enseigner).
  it('indique si l’utilisateur est enseignant, quel que soit son rôle', async () => {
    const admins = await request(asAdmin.getHttpServer()).get('/api/users').expect(200);
    const rows = admins.body as Array<{ id: number; isTeacher: boolean }>;

    expect(rows.find((u) => u.id === targetAdminId)).toMatchObject({ isTeacher: true });
    expect(rows.find((u) => u.id === adminId)).toMatchObject({ isTeacher: false });
    expect(rows.find((u) => u.id === viewerId)).toMatchObject({ isTeacher: false });
  });

  // Vérifie le réglage « souhaite rester dans la même salle » : décoché au départ, modifiable, conservé.
  it('règle la préférence de rester dans la même salle, décochée par défaut', async () => {
    const before = await request(asAdmin.getHttpServer()).get(`/api/users/${viewerId}`).expect(200);
    expect(before.body).toMatchObject({ wantsSameRoom: false });

    const checked = await request(asAdmin.getHttpServer())
      .patch(`/api/users/${viewerId}`)
      .send({ wantsSameRoom: true })
      .expect(200);
    expect(checked.body).toMatchObject({ wantsSameRoom: true });

    // Modifier un autre champ ne remet pas la case à zéro
    const renamed = await request(asAdmin.getHttpServer())
      .patch(`/api/users/${viewerId}`)
      .send({ firstName: 'Prénom modifié' })
      .expect(200);
    expect(renamed.body).toMatchObject({ firstName: 'Prénom modifié', wantsSameRoom: true });

    await request(asAdmin.getHttpServer())
      .patch(`/api/users/${viewerId}`)
      .send({ wantsSameRoom: false })
      .expect(200);
    await request(asAdmin.getHttpServer())
      .patch(`/api/users/${viewerId}`)
      .send({ wantsSameRoom: 'oui' })
      .expect(400);
  });

  // Vérifie qu’un administrateur peut modifier les informations d’un autre administrateur.
  it('permet à un administrateur de modifier un autre administrateur', async () => {
    const response = await request(asAdmin.getHttpServer())
      .patch(`/api/users/${targetAdminId}`)
      .send({ firstName: 'Administrateur modifié' })
      .expect(200);

    expect(response.body).toMatchObject({
      id: targetAdminId,
      username: targetAdmin,
      firstName: 'Administrateur modifié',
      role: 'ADMIN',
    });
  });

  // Vérifie que le navigateur ne ressert pas une liste périmée : il doit revalider sa copie avec
  // l’ETag, qui répond 304 tant que rien ne change, puis la nouvelle liste après une modification.
  it('fait revalider la liste des utilisateurs, qui suit tout de suite une modification', async () => {
    const first = await request(asAdmin.getHttpServer()).get('/api/users').expect(200);
    expect(first.headers['cache-control']).toBe('private, no-cache');
    const etag = first.headers['etag'];
    expect(etag).toEqual(expect.any(String));

    await request(asAdmin.getHttpServer())
      .get('/api/users')
      .set('If-None-Match', etag as string)
      .expect(304);

    await request(asAdmin.getHttpServer())
      .patch(`/api/users/${viewerId}`)
      .send({ firstName: 'Prénom modifié' })
      .expect(200);

    const after = await request(asAdmin.getHttpServer())
      .get('/api/users')
      .set('If-None-Match', etag as string)
      .expect(200);
    const rows = after.body as Array<{ id: number; firstName: string }>;
    expect(rows.find((u) => u.id === viewerId)?.firstName).toBe('Prénom modifié');
  });

  // Vérifie qu’un administrateur ne peut pas supprimer un autre administrateur.
  it('refuse la suppression d’un compte administrateur', async () => {
    await request(asAdmin.getHttpServer()).delete(`/api/users/${targetAdminId}`).expect(403);
    await request(asAdmin.getHttpServer()).get(`/api/users/${targetAdminId}`).expect(200);
  });

  // Vérifie que le mot de passe d’un compte non administrateur peut être réinitialisé, sans
  // qu’aucun hash ne fuite. Passe après le test de `hasPassword` : le viewer a alors un mot de
  // passe définitif, qui doit être effacé.
  it('réinitialise le mot de passe d’un compte non administrateur', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post(`/api/users/${viewerId}/reset-password`)
      .expect(201);
    expect(res.body).toMatchObject({ id: viewerId, username: viewer, hasPassword: false });
    expect(res.body).not.toHaveProperty('passwordHash');
    expect(res.body).not.toHaveProperty('temporaryPasswordHash');
  });

  // Vérifie que le mot de passe d’un compte administrateur ne peut pas être réinitialisé.
  it('refuse de réinitialiser le mot de passe d’un compte administrateur', async () => {
    const res = await request(asAdmin.getHttpServer())
      .post(`/api/users/${adminId}/reset-password`)
      .expect(403);
    expect((res.body as { message: string }).message).toBe(
      "Le mot de passe d'un administrateur ne peut pas être réinitialisé.",
    );

    // Rien n'a été écrit : toujours aucun mot de passe provisoire.
    const stored = await prisma.user.findUniqueOrThrow({ where: { id: adminId } });
    expect(stored.temporaryPasswordHash).toBeNull();
  });
});

describe('Supprimer un utilisateur qui enseigne', () => {
  const adminName = `users-del-admin-${tag}`;
  const teacherName = `users-del-teacher-${tag}`;
  let delAdmin: INestApplication<App>;
  let teacherUserId = 0;
  let teacherId = 0;
  let delYearId = 0;
  let slotId = 0;
  let entryId = 0;

  beforeAll(async () => {
    await prisma.user.create({
      data: {
        username: adminName,
        email: `${adminName}@example.com`,
        firstName: 'Test',
        lastName: tag,
        acronym: 'D1',
        role: 'ADMIN',
      },
    });
    teacherUserId = (
      await prisma.user.create({
        data: {
          username: teacherName,
          email: `${teacherName}@example.com`,
          firstName: 'Test',
          lastName: tag,
          acronym: 'D2',
          role: 'VIEWER',
        },
      })
    ).id;

    const year = await prisma.year.create({
      data: {
        name: `Suppression ${tag}`,
        periodicity: 'SEMESTER',
        weeks: { create: { name: 'S01', number: 1 } },
        promotions: { create: { name: `BUT1 ${tag}` } },
        teachings: {
          create: {
            title: 'Test suppression',
            apogeeCode: `S${tag.slice(0, 8)}`,
            cmHoursInitial: 10,
            tdHoursInitial: 10,
            tpHoursInitial: 10,
          },
        },
      },
      include: { weeks: true, promotions: true, teachings: true },
    });
    delYearId = year.id;
    const [week, promotion, teaching] = [year.weeks[0]!, year.promotions[0]!, year.teachings[0]!];
    teacherId = (await prisma.teacher.create({ data: { userId: teacherUserId, yearId: year.id } }))
      .id;
    slotId = (
      await prisma.slot.create({
        data: {
          weekId: week.id,
          teachingId: teaching.id,
          courseType: 'CM',
          durationMinutes: 90,
          promotionId: promotion.id,
          teachers: { create: { teacherId } },
        },
      })
    ).id;
    entryId = (
      await prisma.timetableEntry.create({
        data: {
          weekId: week.id,
          teachingId: teaching.id,
          courseType: 'CM',
          promotionId: promotion.id,
          durationMinutes: 90,
          teachers: { create: { teacherId } },
        },
      })
    ).id;
    delAdmin = await createTestApp(adminName);
  });

  afterAll(async () => {
    await delAdmin?.close();
    // Si le scénario s'arrête avant de retirer l'enseignant de ses cours, ces liens (NoAction)
    // bloqueraient la suppression en cascade de l'année. teacherId vaut 0 s'il n'a pas été créé.
    await prisma.slotTeacher.deleteMany({ where: { teacherId } });
    await prisma.timetableEntryTeacher.deleteMany({ where: { teacherId } });
    await prisma.year.deleteMany({ where: { id: delYearId } });
    await prisma.user.deleteMany({ where: { username: { in: [adminName, teacherName] } } });
  });

  it('refuse en disant ce qui bloque, puis accepte une fois l’enseignant retiré des cours', async () => {
    const refused = await request(delAdmin.getHttpServer())
      .delete(`/api/users/${teacherUserId}`)
      .expect(409);
    expect((refused.body as { message: string }).message).toBe(
      'Cet utilisateur enseigne dans 1 créneau du prévisionnel et 1 cours placé : retirez-le de ces cours avant de le supprimer.',
    );
    // Rien n'a été supprimé
    await request(delAdmin.getHttpServer()).get(`/api/users/${teacherUserId}`).expect(200);

    await prisma.slotTeacher.deleteMany({ where: { slotId } });
    await prisma.timetableEntryTeacher.deleteMany({ where: { timetableEntryId: entryId } });

    await request(delAdmin.getHttpServer()).delete(`/api/users/${teacherUserId}`).expect(204);
  });
});
