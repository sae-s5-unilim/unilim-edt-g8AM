/**
 * Charge le jeu de données de démo dans une base vide.
 *
 *   pnpm --filter @unilim-edt/api prisma:seed
 *
 * Les fichiers de `data/` sont issus d'un prévisionnel au format CSV, converti par
 * `convertir-previsionnel.ts` (voir le README) ; les promotions, les salles et les libellés
 * viennent des données de l'ancienne application. Chaque élément y est désigné par
 * son nom (salle « R50 », public « BUT1/G1/G1A », enseignant « JL »), jamais par un identifiant.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { z } from 'zod';
import { loadEnv } from '../../src/config/env';
import { hashPassword } from '../../src/modules/auth/password';
import { PrismaClient } from '../../src/generated/prisma/client';
import {
  getDefaultZoneAVacations,
  getFrenchPublicHolidays,
} from '../../src/modules/holidays/holidays.service';
import {
  CourseType,
  Periodicity,
  Role,
  TeacherStatus,
  Weekday,
} from '../../src/generated/prisma/enums';

/**
 * Les SAÉ et le Portfolio ont souvent lieu sans enseignant : dans ce jeu de démo, ils peuvent être
 * placés en autonomie. Dans l'application, c'est une case de la fiche de l'enseignement.
 */
const AUTONOMOUS_TEACHING = /^(SAÉ|SAE|Portfolio)/i;

// ---------------------------------------------------------------------------
// Format des fichiers de données
// ---------------------------------------------------------------------------

const courseType = z.enum(CourseType);
const weekday = z.enum(Weekday);
const time = z.string().regex(/^\d{2}:\d{2}$/, 'heure au format HH:MM');
const hourVolume = z.tuple([z.number().nonnegative(), z.number().nonnegative().nullable()]);

const schemas = {
  years: z.array(
    z.object({
      key: z.string(),
      name: z.string(),
      startDate: z.string().optional(),
      schoolZone: z.string().optional(),
      /** Vacances de l'année ; sans elles, le calendrier intégré de la zone A sert de repli. */
      vacations: z
        .array(z.object({ name: z.string(), startDate: z.string(), endDate: z.string() }))
        .optional(),
      periodicity: z.enum(Periodicity),
      periods: z.array(z.number().int().positive()),
      weeks: z.array(z.object({ number: z.number().int().positive(), name: z.string() })),
    }),
  ),
  users: z.array(
    z.object({
      username: z.string(),
      email: z.email(),
      firstName: z.string(),
      lastName: z.string(),
      acronym: z.string().max(3),
      role: z.enum(Role),
    }),
  ),
  teachers: z.record(
    z.string(),
    z.array(z.object({ acronym: z.string(), status: z.enum(TeacherStatus).optional() })),
  ),
  promotions: z.array(
    z.object({
      year: z.string(),
      name: z.string(),
      periods: z.array(z.number().int().positive()),
      groups: z.array(
        z.object({
          name: z.string(),
          subgroups: z.array(
            z.object({ name: z.string(), studentsCount: z.number().int().nonnegative() }),
          ),
        }),
      ),
    }),
  ),
  teachings: z.array(
    z.object({
      year: z.string(),
      period: z.number().int().positive().nullable(),
      apogeeCode: z.string().max(10),
      title: z.string(),
      cm: hourVolume,
      td: hourVolume,
      tp: hourVolume,
    }),
  ),
  rooms: z.array(
    z.object({
      name: z.string(),
      seatCapacity: z.number().int().nonnegative(),
      computerCapacity: z.number().int().nonnegative(),
      examCapacity: z.number().int().nonnegative(),
    }),
  ),
  courseTypeStyles: z.array(
    z.object({ courseType, name: z.string(), color: z.string(), position: z.number().int() }),
  ),
  labels: z.array(z.object({ originalName: z.string(), customName: z.string().nullable() })),
  teachingRooms: z.record(z.string(), z.partialRecord(courseType, z.array(z.string()))),
  roomAvailabilities: z.array(
    z.object({
      room: z.string(),
      year: z.string(),
      week: z.number().int().positive().optional(),
      weekday,
      start: time,
      end: time,
    }),
  ),
  slots: z.object({
    year: z.string(),
    slots: z.array(
      z.tuple([
        z.number().int().positive(), // semaine
        z.string(), // code Apogée
        z.string(), // public
        courseType,
        z.number().int().positive(), // durée en minutes
        z.array(z.string()), // enseignants
      ]),
    ),
  }),
  timetableEntries: z.object({
    entries: z.array(
      z.tuple([
        z.number().int().positive().nullable(), // n° du créneau prévisionnel
        z.number().int().positive(), // semaine
        z.string(), // code Apogée
        z.string(), // public
        courseType,
        weekday,
        time, // début
        z.number().int().positive(), // durée en minutes
        z.array(z.string()), // salles
        z.array(z.string()), // enseignants
      ]),
    ),
  }),
};

const DATA_FILES: Record<keyof typeof schemas, string> = {
  years: 'years',
  users: 'users',
  teachers: 'teachers',
  promotions: 'promotions',
  teachings: 'teachings',
  rooms: 'rooms',
  courseTypeStyles: 'course-type-styles',
  labels: 'labels',
  teachingRooms: 'teaching-rooms',
  roomAvailabilities: 'room-availabilities',
  slots: 'slots',
  timetableEntries: 'timetable-entries',
};

function load<K extends keyof typeof schemas>(name: K): z.infer<(typeof schemas)[K]> {
  const file = resolve(__dirname, 'data', `${DATA_FILES[name]}.json`);
  const content: unknown = JSON.parse(readFileSync(file, 'utf8'));
  const result = schemas[name].safeParse(content);
  if (!result.success) {
    throw new Error(`${DATA_FILES[name]}.json invalide :\n${z.prettifyError(result.error)}`);
  }
  return result.data as z.infer<(typeof schemas)[K]>;
}

// ---------------------------------------------------------------------------
// Outils
// ---------------------------------------------------------------------------

/**
 * « 08:30 » -> valeur d'une colonne `time`. Prisma représente une heure seule par une date
 * du 1er janvier 1970 en UTC ; seule l'heure est enregistrée.
 */
const toTime = (value: string): Date => new Date(`1970-01-01T${value}:00.000Z`);

/** Récupère une valeur dans une table de correspondance, ou explique ce qui manque. */
function lookup<T>(map: Map<string, T>, key: string, what: string): T {
  const value = map.get(key);
  if (value === undefined) {
    throw new Error(`${what} introuvable : « ${key} »`);
  }
  return value;
}

// ---------------------------------------------------------------------------
// Chargement
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const envFile = resolve(process.cwd(), '../../.env');
  try {
    process.loadEnvFile(envFile);
  } catch {
    // Pas de .env : variables fournies par l'environnement (CI, conteneur).
  }
  const env = loadEnv();
  /**
   * Mot de passe de démonstration, identique à celui des seeders de l'ancienne application :
   * « admin123 », « reader123 », « extended123 », et pour un enseignant son trigramme en
   * minuscules suivi de 123. Le seed ne tourne jamais en production.
   */
  const initialPassword = (username: string): string => `${username.toLowerCase()}123`;
  /**
   * Comptes de démo qui se connectent directement : leur mot de passe est posé comme définitif.
   * Les enseignants reçoivent un mot de passe provisoire et devront choisir le leur.
   */
  const SERVICE_ACCOUNTS = ['admin', 'reader', 'extended'];

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  });

  try {
    if ((await prisma.user.count()) > 0) {
      throw new Error(
        'La base contient déjà des données. Le jeu de démo se charge sur une base vide : ' +
          'repartir de zéro avec « pnpm --filter @unilim-edt/api prisma:reset ».',
      );
    }

    const data = {
      years: load('years'),
      users: load('users'),
      teachers: load('teachers'),
      promotions: load('promotions'),
      teachings: load('teachings'),
      rooms: load('rooms'),
      courseTypeStyles: load('courseTypeStyles'),
      labels: load('labels'),
      teachingRooms: load('teachingRooms'),
      roomAvailabilities: load('roomAvailabilities'),
      slots: load('slots'),
      timetableEntries: load('timetableEntries'),
    };

    await prisma.$transaction(
      async (tx) => {
        // Années, périodes, semaines
        const yearIds = new Map<string, number>();
        const periodIds = new Map<string, number>();
        const weekIds = new Map<string, number>();
        for (const y of data.years) {
          const startDate = y.startDate ? new Date(`${y.startDate}T00:00:00.000Z`) : null;
          const year = await tx.year.create({
            data: {
              name: y.name,
              startDate,
              schoolZone: y.schoolZone,
              periodicity: y.periodicity,
              periods: { create: y.periods.map((number) => ({ number })) },
              weeks: { create: y.weeks },
            },
            include: { periods: true, weeks: true },
          });
          yearIds.set(y.key, year.id);
          for (const p of year.periods) periodIds.set(`${y.key}|${p.number}`, p.id);
          for (const w of year.weeks) weekIds.set(`${y.key}|${w.number}`, w.id);

          // Si une date de rentrée est fournie, pré-remplir les jours fériés et vacances,
          // puis calculer les dates de chaque semaine.
          if (startDate) {
            const startYear = startDate.getUTCFullYear();
            const endYear = startYear + 1;
            const holidaysData: Array<{
              yearId: number;
              name: string;
              startDate: Date;
              endDate: Date;
              isVacation: boolean;
              isActive: boolean;
            }> = [];

            // Jours fériés officiels
            for (const yr of [startYear, endYear]) {
              const fHolidays = getFrenchPublicHolidays(yr);
              for (const [dateStr, name] of Object.entries(fHolidays)) {
                holidaysData.push({
                  yearId: year.id,
                  name,
                  startDate: new Date(`${dateStr}T00:00:00.000Z`),
                  endDate: new Date(`${dateStr}T00:00:00.000Z`),
                  isVacation: false,
                  isActive: true,
                });
              }
            }

            // Vacances : celles du fichier, sinon le calendrier intégré de la zone A
            const vacations = y.vacations ?? getDefaultZoneAVacations(startYear, endYear);
            for (const vac of vacations) {
              holidaysData.push({
                yearId: year.id,
                name: vac.name,
                startDate: new Date(`${vac.startDate}T00:00:00.000Z`),
                endDate: new Date(`${vac.endDate}T00:00:00.000Z`),
                isVacation: true,
                isActive: true,
              });
            }

            await tx.holiday.createMany({ data: holidaysData });

            // Calcul des dates des semaines en sautant les semaines complètes de vacances
            const isWeekInVacation = (monday: Date): boolean => {
              let daysInVacation = 0;
              for (let d = 0; d < 5; d++) {
                const day = new Date(monday);
                day.setUTCDate(day.getUTCDate() + d);
                const dayTime = day.getTime();
                const inVac = vacations.some((v) => {
                  const s = new Date(`${v.startDate}T00:00:00.000Z`).getTime();
                  const e = new Date(`${v.endDate}T00:00:00.000Z`).getTime();
                  return dayTime >= s && dayTime <= e;
                });
                if (inVac) daysInVacation++;
              }
              return daysInVacation >= 3;
            };

            const cur = new Date(startDate);
            for (const w of year.weeks) {
              while (isWeekInVacation(cur)) {
                cur.setUTCDate(cur.getUTCDate() + 7);
              }
              const wStart = new Date(cur);
              const wEnd = new Date(cur);
              wEnd.setUTCDate(wEnd.getUTCDate() + 5);
              await tx.week.update({
                where: { id: w.id },
                data: { startDate: wStart, endDate: wEnd },
              });
              cur.setUTCDate(cur.getUTCDate() + 7);
            }
          }
        }

        // Utilisateurs et enseignants, avec le mot de passe que posaient les seeders d'origine :
        // définitif pour les trois comptes de service, provisoire pour les enseignants, qui
        // devront choisir le leur à la première connexion.
        const users = await tx.user.createManyAndReturn({
          data: await Promise.all(
            data.users.map(async (user) => {
              const hash = await hashPassword(initialPassword(user.username));
              return SERVICE_ACCOUNTS.includes(user.username)
                ? { ...user, passwordHash: hash }
                : { ...user, temporaryPasswordHash: hash };
            }),
          ),
        });
        const userIds = new Map(users.map((u) => [u.acronym, u.id]));
        const teacherIds = new Map<string, number>();
        for (const [yearKey, acronyms] of Object.entries(data.teachers)) {
          const yearId = lookup(yearIds, yearKey, 'Année');
          const teachers = await tx.teacher.createManyAndReturn({
            data: acronyms.map(({ acronym, status }) => ({
              yearId,
              userId: lookup(userIds, acronym, 'Utilisateur'),
              status: status ?? null,
            })),
            include: { user: true },
          });
          for (const t of teachers) teacherIds.set(`${yearKey}|${t.user.acronym}`, t.id);
        }

        // Promotions, groupes, sous-groupes : « BUT1 », « BUT1/G1 », « BUT1/G1/G1A »
        type Audience = { promotionId: number; groupId?: number; subgroupId?: number };
        const audiences = new Map<string, Audience>();
        for (const p of data.promotions) {
          const promotion = await tx.promotion.create({
            data: {
              yearId: lookup(yearIds, p.year, 'Année'),
              name: p.name,
              periods: {
                create: p.periods.map((n) => ({
                  periodId: lookup(periodIds, `${p.year}|${n}`, 'Période'),
                })),
              },
              groups: {
                create: p.groups.map((g) => ({
                  name: g.name,
                  subgroups: { create: g.subgroups },
                })),
              },
            },
            include: { groups: { include: { subgroups: true } } },
          });
          audiences.set(p.name, { promotionId: promotion.id });
          for (const g of promotion.groups) {
            audiences.set(`${p.name}/${g.name}`, { promotionId: promotion.id, groupId: g.id });
            for (const s of g.subgroups) {
              audiences.set(`${p.name}/${g.name}/${s.name}`, {
                promotionId: promotion.id,
                subgroupId: s.id,
              });
            }
          }
        }

        // Salles, affichage
        const rooms = await tx.room.createManyAndReturn({ data: data.rooms });
        const roomIds = new Map(rooms.map((r) => [r.name, r.id]));
        await tx.courseTypeStyle.createMany({ data: data.courseTypeStyles });
        await tx.label.createMany({ data: data.labels });

        // Enseignements et salles possibles
        const teachingIds = new Map<string, number>();
        for (const t of data.teachings) {
          const teaching = await tx.teaching.create({
            data: {
              yearId: lookup(yearIds, t.year, 'Année'),
              periodId:
                t.period === null ? null : lookup(periodIds, `${t.year}|${t.period}`, 'Période'),
              apogeeCode: t.apogeeCode,
              title: t.title,
              cmHoursInitial: t.cm[0],
              cmHoursContinued: t.cm[1],
              tdHoursInitial: t.td[0],
              tdHoursContinued: t.td[1],
              tpHoursInitial: t.tp[0],
              tpHoursContinued: t.tp[1],
              allowsAutonomy: AUTONOMOUS_TEACHING.test(t.title),
            },
          });
          teachingIds.set(`${t.year}|${t.apogeeCode}`, teaching.id);
        }
        const slotYear = data.slots.year;
        await tx.teachingRoom.createMany({
          data: Object.entries(data.teachingRooms).flatMap(([code, byType]) =>
            Object.entries(byType).flatMap(([type, names]) =>
              (names ?? []).map((name) => ({
                teachingId: lookup(teachingIds, `${slotYear}|${code}`, 'Enseignement'),
                roomId: lookup(roomIds, name, 'Salle'),
                courseType: courseType.parse(type),
              })),
            ),
          ),
        });

        await tx.roomAvailability.createMany({
          data: data.roomAvailabilities.flatMap((u) => {
            const roomId = lookup(roomIds, u.room, 'Salle');
            const yearId = lookup(yearIds, u.year, 'Année');
            // Les données d'origine ne contiennent que des indisponibilités.
            if (u.week !== undefined) {
              return [
                {
                  roomId,
                  yearId,
                  weekId: lookup(weekIds, `${u.year}|${u.week}`, 'Semaine'),
                  recurrent: false as boolean,
                  seriesId: null as string | null,
                  kind: 'UNAVAILABLE' as const,
                  weekday: u.weekday,
                  startTime: toTime(u.start),
                  endTime: toTime(u.end),
                },
              ];
            }
            const seriesId: string | null = crypto.randomUUID();
            const yearDef = data.years.find((y) => y.key === u.year);
            return (yearDef?.weeks ?? []).map((w) => ({
              roomId,
              yearId,
              weekId: lookup(weekIds, `${u.year}|${w.number}`, 'Semaine'),
              recurrent: true as boolean,
              seriesId,
              kind: 'UNAVAILABLE' as const,
              weekday: u.weekday,
              startTime: toTime(u.start),
              endTime: toTime(u.end),
            }));
          }),
        });

        // Calendrier prévisionnel
        const slotInputs = data.slots.slots.map(([week, code, audience, type, minutes]) => {
          const a = lookup(audiences, audience, 'Public');
          return {
            weekId: lookup(weekIds, `${slotYear}|${week}`, 'Semaine'),
            teachingId: lookup(teachingIds, `${slotYear}|${code}`, 'Enseignement'),
            courseType: type,
            durationMinutes: minutes,
            // Un créneau vise exactement un public (contrainte de la base).
            promotionId: a.groupId || a.subgroupId ? null : a.promotionId,
            groupId: a.groupId ?? null,
            subgroupId: a.subgroupId ?? null,
          };
        });
        const slots = await tx.slot.createManyAndReturn({ data: slotInputs });
        slots.forEach((slot, i) => {
          const input = slotInputs[i];
          if (!input || slot.weekId !== input.weekId || slot.teachingId !== input.teachingId) {
            throw new Error(`Créneau n° ${i + 1} : ordre de création inattendu`);
          }
        });
        await tx.slotTeacher.createMany({
          data: data.slots.slots.flatMap(([, , , , , acronyms], i) =>
            acronyms.map((a) => ({
              slotId: slots[i]!.id,
              teacherId: lookup(teacherIds, `${slotYear}|${a}`, 'Enseignant'),
            })),
          ),
        });

        // Emploi du temps
        for (const [
          slotNumber,
          week,
          code,
          audience,
          type,
          day,
          start,
          minutes,
          roomNames,
          acronyms,
        ] of data.timetableEntries.entries) {
          const a = lookup(audiences, audience, 'Public');
          await tx.timetableEntry.create({
            data: {
              slotId: slotNumber === null ? null : slots[slotNumber - 1]!.id,
              weekId: lookup(weekIds, `${slotYear}|${week}`, 'Semaine'),
              teachingId: lookup(teachingIds, `${slotYear}|${code}`, 'Enseignement'),
              courseType: type,
              promotionId: a.promotionId,
              groupId: a.groupId ?? null,
              subgroupId: a.subgroupId ?? null,
              weekday: day,
              startTime: toTime(start),
              durationMinutes: minutes,
              rooms: { create: roomNames.map((n) => ({ roomId: lookup(roomIds, n, 'Salle') })) },
              teachers: {
                create: acronyms.map((t) => ({
                  teacherId: lookup(teacherIds, `${slotYear}|${t}`, 'Enseignant'),
                })),
              },
            },
          });
        }

        // Affectations enseignants-enseignements (cours complet : CM, TD, TP)
        const teacherTeachingPairs = new Map<string, { teachingId: number; teacherId: number }>();
        for (const [, code, , , , acronyms] of data.slots.slots) {
          const teachingId = lookup(teachingIds, `${slotYear}|${code}`, 'Enseignement');
          for (const a of acronyms) {
            const teacherId = lookup(teacherIds, `${slotYear}|${a}`, 'Enseignant');
            teacherTeachingPairs.set(`${teachingId}|${teacherId}`, { teachingId, teacherId });
          }
        }
        for (const [, , code, , , , , , , acronyms] of data.timetableEntries.entries) {
          const teachingId = lookup(teachingIds, `${slotYear}|${code}`, 'Enseignement');
          for (const a of acronyms) {
            const teacherId = lookup(teacherIds, `${slotYear}|${a}`, 'Enseignant');
            teacherTeachingPairs.set(`${teachingId}|${teacherId}`, { teachingId, teacherId });
          }
        }

        const completeCourseTypes = [CourseType.CM, CourseType.TD, CourseType.TP];
        await tx.teacherTeaching.createMany({
          data: Array.from(teacherTeachingPairs.values()).flatMap(({ teachingId, teacherId }) =>
            completeCourseTypes.map((courseType) => ({
              teachingId,
              teacherId,
              courseType,
              hours: null,
            })),
          ),
        });
      },
      { timeout: 120_000 },
    );

    const counts = {
      utilisateurs: await prisma.user.count(),
      enseignants: await prisma.teacher.count(),
      enseignements: await prisma.teaching.count(),
      'affectations enseignants': await prisma.teacherTeaching.count(),
      salles: await prisma.room.count(),
      'créneaux prévisionnels': await prisma.slot.count(),
      'cours placés': await prisma.timetableEntry.count(),
    };
    console.log('Jeu de démo chargé :');
    for (const [label, count] of Object.entries(counts))
      console.log(`  ${label.padEnd(24)} ${count}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
