import type { INestApplication } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestApp, unique } from './helpers';

/**
 * Import du prévisionnel depuis un export CSV (`POST /years/:yearId/slots/csv`), sur une année
 * créée pour le test et supprimée à la fin.
 */
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});
const tag = unique();
const admin = `test-admin-${tag}`;
const teacherUser = `test-dupont-${tag}`;

let asAdmin: INestApplication<App>;
const ids = {
  yearId: 0,
  promotionId: 0,
  week1: 0,
  week3: 0,
  teachingId: 0,
  teacherId: 0,
  g1: 0,
  g2: 0,
  g1b: 0,
};

beforeAll(async () => {
  await prisma.user.create({
    data: {
      username: admin,
      email: `${admin}@example.com`,
      firstName: 'Test',
      lastName: tag,
      acronym: `V1${tag.slice(0, 1)}`,
      role: 'ADMIN',
    },
  });
  const user = await prisma.user.create({
    data: {
      username: teacherUser,
      email: `${teacherUser}@example.com`,
      firstName: 'Jean',
      lastName: `Dupont${tag}`,
      acronym: `V2${tag.slice(0, 1)}`,
      role: 'VIEWER',
    },
  });

  const year = await prisma.year.create({
    data: {
      name: `Import ${tag}`,
      periodicity: 'SEMESTER',
      weeks: {
        create: [
          { name: 'S1', number: 1 },
          { name: 'S3', number: 3 },
        ],
      },
      promotions: { create: { name: `BUT1 ${tag}` } },
      teachings: {
        create: {
          title: 'R1.01 Initiation',
          apogeeCode: `I${tag}`,
          cmHoursInitial: 10,
          tdHoursInitial: 8,
          tpHoursInitial: 6,
        },
      },
    },
    include: { weeks: { orderBy: { number: 'asc' } }, promotions: true, teachings: true },
  });
  ids.yearId = year.id;
  ids.week1 = year.weeks[0]!.id;
  ids.week3 = year.weeks[1]!.id;
  ids.promotionId = year.promotions[0]!.id;
  ids.teachingId = year.teachings[0]!.id;

  const g1 = await prisma.group.create({
    data: {
      promotionId: ids.promotionId,
      name: 'G1',
      subgroups: { create: [{ name: 'G1A' }, { name: 'G1B' }] },
    },
    include: { subgroups: true },
  });
  ids.g1 = g1.id;
  ids.g1b = g1.subgroups.find((subgroup) => subgroup.name === 'G1B')!.id;
  ids.g2 = (await prisma.group.create({ data: { promotionId: ids.promotionId, name: 'G2' } })).id;

  ids.teacherId = (await prisma.teacher.create({ data: { userId: user.id, yearId: year.id } })).id;

  // Un créneau de la semaine 1 (remplacée par l'import) et un de la semaine 3 (absente du fichier)
  for (const weekId of [ids.week1, ids.week3]) {
    await prisma.slot.create({
      data: {
        weekId,
        teachingId: ids.teachingId,
        courseType: 'CM',
        durationMinutes: 60,
        promotionId: ids.promotionId,
      },
    });
  }

  asAdmin = await createTestApp(admin);
});

afterAll(async () => {
  await prisma.slot.deleteMany({ where: { week: { yearId: ids.yearId } } });
  await prisma.year.deleteMany({ where: { id: ids.yearId } });
  await prisma.user.deleteMany({ where: { username: { in: [admin, teacherUser] } } });
  await asAdmin.close();
  await prisma.$disconnect();
});

const upload = (csv: string) =>
  request(asAdmin.getHttpServer())
    .post(`/api/years/${ids.yearId}/slots/csv`)
    .attach('file', Buffer.from(csv, 'utf-8'), 'previsionnel.csv');

describe('Importer le prévisionnel depuis un fichier CSV', () => {
  it('refuse une requête sans fichier, ou un fichier sans ligne', async () => {
    const noFile = await request(asAdmin.getHttpServer())
      .post(`/api/years/${ids.yearId}/slots/csv`)
      .expect(400);
    expect(noFile.body).toMatchObject({ message: 'Aucun fichier CSV fourni.' });
    const headerOnly = await upload(
      'nom;prenom;x;annee;semaine;matiere;cm;td;tp;groupe\n\n',
    ).expect(400);
    expect(headerOnly.body).toMatchObject({
      message: 'Le fichier est vide ou ne contient que l’en-tête.',
    });
  });

  it('crée les créneaux, les semaines et les matières manquantes, et remplace ceux des semaines du fichier', async () => {
    const csv = [
      'nom;prenom;x;annee;semaine;matiere;cm;td;tp;groupe',
      // CM de la promotion, avec son enseignant
      `Dupont${tag};Jean;;1;1;R1.01 Initiation;1,5;0;0;0`,
      // TD du groupe 1 (« 11 » : promotion 1, groupe 1) ; la lettre finale du code est ignorée
      `Dupont${tag};Jean;;1;1;R1.01B;0;2;0;11`,
      // TP de la partie B du groupe 1, dans une semaine 2 que l'année n'a pas
      ';;;1;2;R1.01;0;0;3;112',
      // Matière inconnue de l'année : créée avec un code provisoire
      ';;;1;1;Portfolio;0;1;0;12',
      ';;;1;1;Portfolio;0;0,5;0;12',
      // Groupe introuvable : pas importée, listée avec sa raison
      ';;;1;1;R1.01;0;1;0;19',
      // Sans matière, ou trop courte : ignorées
      ';;;1;1;;0;1;0;1',
      'ligne;courte',
    ].join('\r\n');

    const res = await upload(csv).expect(201);
    const portfolio = await prisma.teaching.findFirstOrThrow({
      where: { yearId: ids.yearId, title: 'Portfolio' },
    });
    expect(res.body).toEqual({
      success: true,
      importedCount: 5,
      weeksImpacted: 2,
      createdTeachings: [{ id: portfolio.id, title: 'Portfolio', apogeeCode: 'XXX_PORTFO' }],
      skippedSlots: [
        {
          weekName: 'S1',
          teachingCode: `I${tag}`,
          teachingTitle: 'R1.01 Initiation',
          courseType: 'TD',
          audience: '19',
          durationMinutes: 60,
          teacherName: null,
          reason: `Groupe introuvable : pas de groupe n°9 dans la promotion BUT1 ${tag} (code 19).`,
        },
      ],
    });
    expect(portfolio.tdHoursInitial.toNumber()).toBe(1.5);
    expect(portfolio.tpRequiresComputers).toBe(true);

    const week2 = await prisma.week.findFirstOrThrow({ where: { yearId: ids.yearId, number: 2 } });
    expect(week2.name).toBe('S2');

    const slots = await prisma.slot.findMany({
      where: { week: { yearId: ids.yearId } },
      include: { teachers: true },
      orderBy: { id: 'asc' },
    });
    const summary = slots.map((slot) => ({
      weekId: slot.weekId,
      teachingId: slot.teachingId,
      courseType: slot.courseType,
      durationMinutes: slot.durationMinutes,
      audience: [slot.promotionId, slot.groupId, slot.subgroupId],
      teacherIds: slot.teachers.map((link) => link.teacherId),
    }));
    expect(summary).toEqual([
      // La semaine 3 n'est pas dans le fichier : son créneau reste
      {
        weekId: ids.week3,
        teachingId: ids.teachingId,
        courseType: 'CM',
        durationMinutes: 60,
        audience: [ids.promotionId, null, null],
        teacherIds: [],
      },
      {
        weekId: ids.week1,
        teachingId: ids.teachingId,
        courseType: 'CM',
        durationMinutes: 90,
        audience: [ids.promotionId, null, null],
        teacherIds: [ids.teacherId],
      },
      {
        weekId: ids.week1,
        teachingId: ids.teachingId,
        courseType: 'TD',
        durationMinutes: 120,
        audience: [null, ids.g1, null],
        teacherIds: [ids.teacherId],
      },
      {
        weekId: ids.week1,
        teachingId: portfolio.id,
        courseType: 'TD',
        durationMinutes: 60,
        audience: [null, ids.g2, null],
        teacherIds: [],
      },
      {
        weekId: ids.week1,
        teachingId: portfolio.id,
        courseType: 'TD',
        durationMinutes: 30,
        audience: [null, ids.g2, null],
        teacherIds: [],
      },
      // Les créneaux sont écrits semaine par semaine, dans l'ordre des numéros de semaine
      {
        weekId: week2.id,
        teachingId: ids.teachingId,
        courseType: 'TP',
        durationMinutes: 180,
        audience: [null, null, ids.g1b],
        teacherIds: [],
      },
    ]);
  });

  it('accepte la tabulation comme délimiteur, même quand le nom et le prénom sont vides', async () => {
    const csv = [
      'nom\tprenom\tx\tannee\tsemaine\tmatiere\tcm\ttd\ttp\tgroupe',
      'Martin\tPaul\tx\t1\t3\tR1.01\t2\t0\t0\t0',
      // Les colonnes vides en tête de ligne comptent : la ligne garde ses dix colonnes
      '\t\t\t1\t3\tR1.01\t1\t0\t0\t0',
    ].join('\n');
    const res = await upload(csv).expect(201);
    expect(res.body).toMatchObject({ importedCount: 2, weeksImpacted: 1, createdTeachings: [] });
    const week3 = await prisma.slot.findMany({
      where: { weekId: ids.week3 },
      orderBy: { id: 'asc' },
    });
    expect(week3.map((slot) => slot.durationMinutes)).toEqual([120, 60]);
  });
});
