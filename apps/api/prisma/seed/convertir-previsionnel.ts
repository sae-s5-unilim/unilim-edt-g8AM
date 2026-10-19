/**
 * Régénère le jeu de démo à partir d'un prévisionnel au format CSV.
 *
 *   pnpm --filter @unilim-edt/api prisma:convertir-previsionnel chemin/vers/prev.csv
 *
 * Lit `data/promotions.json` et l'ancien référentiel `data/referentiel/` (enseignements, salles
 * possibles, comptes), et réécrit les fichiers de `data/` : années, comptes, enseignants,
 * enseignements, salles possibles et calendrier prévisionnel. Le CSV n'est pas versionné : il
 * contient des noms d'enseignants et des volumes horaires réels.
 *
 * Relançable : les entrées (CSV, `promotions.json`, `referentiel/`) ne sont jamais modifiées.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  convert,
  parseCsv,
  type PromotionRef,
  type TeachingRef,
  type TeachingRoomsRef,
  type UserRef,
} from './previsionnel';

const YEAR = '2024-2025-S';
const WEEK_COUNT = 38;
const SERVICE_ACCOUNTS = ['admin', 'reader', 'extended'];

const dataDir = resolve(__dirname, 'data');
const read = <T>(...path: string[]): T =>
  JSON.parse(readFileSync(resolve(dataDir, ...path), 'utf8')) as T;
const write = (file: string, content: string): void =>
  writeFileSync(resolve(dataDir, file), `${content}\n`, 'utf8');
const json = (value: unknown): string => JSON.stringify(value, null, 2);

const csvPath = process.argv[2];
if (!csvPath) {
  console.error('Usage : prisma:convertir-previsionnel chemin/vers/prev.csv');
  process.exit(1);
}

const output = convert({
  rows: parseCsv(readFileSync(resolve(process.cwd(), csvPath), 'utf8')),
  year: YEAR,
  weekCount: WEEK_COUNT,
  promotions: read<PromotionRef[]>('promotions.json'),
  users: read<UserRef[]>('referentiel', 'users.json'),
  teachings: read<TeachingRef[]>('referentiel', 'teachings.json'),
  teachingRooms: read<TeachingRoomsRef>('referentiel', 'teaching-rooms.json'),
  serviceAccounts: SERVICE_ACCOUNTS,
});

write('years.json', json(output.years));
write('users.json', json(output.users));
write('teachers.json', json(output.teachers));
write('teachings.json', json(output.teachings));
write('teaching-rooms.json', json(output.teachingRooms));
// Un créneau par ligne, comme dans l'ancien fichier : un diff reste lisible.
write(
  'slots.json',
  `{\n  "year": ${JSON.stringify(output.slots.year)},\n  "slots": [\n${output.slots.slots
    .map((slot) => `    ${JSON.stringify(slot)}`)
    .join(',\n')}\n  ]\n}`,
);
// Le prévisionnel n'est accompagné d'aucun emploi du temps : c'est au solveur de le produire.
write('timetable-entries.json', json({ entries: [] }));

console.log(output.report.join('\n'));
