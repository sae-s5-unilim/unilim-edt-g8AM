import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client';

/**
 * Copie écrite par le worker (`solver/annulation.py`) dans `generations.snapshot`, juste avant
 * d'écrire le résultat : les cours qu'il pouvait remplacer, leurs salles et leurs enseignants, et
 * les identifiants des cours qu'il a créés. Les lignes gardent les noms de colonnes de la base.
 */
const snapshotSchema = z.object({
  entries: z.array(z.looseObject({ id: z.number().int() })),
  rooms: z.array(z.looseObject({ timetable_entry_id: z.number().int() })),
  teachers: z.array(z.looseObject({ timetable_entry_id: z.number().int() })),
  createdIds: z.array(z.number().int()),
});

/**
 * Remet les cours d'une promotion comme avant l'écriture d'une génération : retire ce qu'elle a
 * créé et recrée à l'identique (mêmes identifiants) ce qu'elle avait remplacé ou modifié. Les
 * autres cours (verrouillés, reportés, ajoutés à la main depuis) ne sont pas touchés.
 */
export async function restoreSnapshot(
  tx: Prisma.TransactionClient,
  scope: { weekId: number; promotionId: number },
  raw: unknown,
): Promise<void> {
  const snapshot = snapshotSchema.parse(raw);
  const touched = [...snapshot.createdIds, ...snapshot.entries.map(({ id }) => id)];
  if (touched.length === 0) return;

  // Un cours reporté pendant la génération reste en place : sa copie pointe vers lui
  await tx.$executeRaw`
    DELETE FROM timetable_entries
     WHERE id = ANY(${touched}::int[])
       AND week_id = ${scope.weekId} AND promotion_id = ${scope.promotionId}
       AND postponed_to_id IS NULL
       AND id NOT IN (SELECT postponed_to_id FROM timetable_entries
                       WHERE postponed_to_id IS NOT NULL)`;

  await tx.$executeRaw`
    INSERT INTO timetable_entries
    SELECT * FROM jsonb_populate_recordset(
      NULL::timetable_entries, ${JSON.stringify(snapshot.entries)}::jsonb)
    ON CONFLICT DO NOTHING`;
  await tx.$executeRaw`
    INSERT INTO timetable_entry_rooms
    SELECT * FROM jsonb_populate_recordset(
      NULL::timetable_entry_rooms, ${JSON.stringify(snapshot.rooms)}::jsonb)
    ON CONFLICT DO NOTHING`;
  await tx.$executeRaw`
    INSERT INTO timetable_entry_teachers
    SELECT * FROM jsonb_populate_recordset(
      NULL::timetable_entry_teachers, ${JSON.stringify(snapshot.teachers)}::jsonb)
    ON CONFLICT DO NOTHING`;
}
