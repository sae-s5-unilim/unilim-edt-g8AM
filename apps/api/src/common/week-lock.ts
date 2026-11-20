import { ServiceUnavailableException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '../generated/prisma/client';

/**
 * Premier entier de la clé des verrous de semaine. Les verrous consultatifs sont communs à
 * toute la base : cette valeur réserve les nôtres aux semaines de l'emploi du temps.
 */
export const WEEK_LOCK_NAMESPACE = 4201;

/** Temps laissé à une écriture pour obtenir le verrou de la semaine et se terminer. */
const WEEK_LOCK_TIMEOUT_MS = 10_000;

/**
 * Exécute `run` dans une transaction, seul à écrire dans l'emploi du temps de la semaine.
 *
 * Deux écritures simultanées sur la même semaine passent l'une après l'autre : la seconde
 * attend la fin de la première, puis relit la semaine et voit donc ce qu'elle a réservé.
 * Le verrou tombe tout seul à la fin de la transaction, validée ou annulée.
 */
export async function withWeekLock<T>(
  prisma: PrismaClient,
  weekId: number,
  run: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // $executeRaw et non $queryRaw : la fonction renvoie `void`, que Prisma ne sait pas lire
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${WEEK_LOCK_NAMESPACE}::int, ${weekId}::int)`;
        return run(tx);
      },
      { timeout: WEEK_LOCK_TIMEOUT_MS },
    );
  } catch (error) {
    // P2028 : la transaction a dépassé son délai, une autre écriture garde la semaine trop longtemps
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2028') {
      throw new ServiceUnavailableException(
        'L’emploi du temps de cette semaine est en cours de modification. Réessayez dans un instant.',
      );
    }
    throw error;
  }
}
