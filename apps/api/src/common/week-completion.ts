import { ConflictException } from '@nestjs/common';
import { WEEK_COMPLETED_MESSAGE } from '@unilim-edt/shared';
import type { PrismaClient } from '../generated/prisma/client';

/**
 * Une semaine marquée « réalisée » ne se modifie plus (#547) : ni son emploi du temps, ni sa
 * génération. Lève 404 si la semaine n'existe pas, 409 si elle est réalisée.
 *
 * À appeler en tête de chaque écriture sur l'emploi du temps d'une semaine. Les lectures ne sont
 * pas concernées.
 */
export async function assertWeekNotCompleted(
  prisma: Pick<PrismaClient, 'week'>,
  weekId: number,
): Promise<void> {
  const week = await prisma.week.findUniqueOrThrow({
    where: { id: weekId },
    select: { isCompleted: true },
  });
  if (week.isCompleted) {
    throw new ConflictException(WEEK_COMPLETED_MESSAGE);
  }
}
