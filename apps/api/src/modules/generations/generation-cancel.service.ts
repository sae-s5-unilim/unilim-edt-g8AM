import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { GENERATION_NOTHING_TO_CANCEL_MESSAGE, type Generation } from '@unilim-edt/shared';
import { assertWeekNotCompleted } from '../../common/week-completion';
import { withWeekLock } from '../../common/week-lock';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { restoreSnapshot } from './generation-snapshot';
import { toGeneration } from './generations.service';

/**
 * Annulation d'un lancement : les demandes d'un même clic sur « Générer » (une par promotion).
 * Celles qui attendent ou tournent sont arrêtées, et celles déjà écrites sont défaites : l'emploi
 * du temps redevient celui d'avant le clic.
 */
@Injectable()
export class GenerationCancelService {
  constructor(private readonly prisma: PrismaService) {}

  async cancelBatch(batchId: string): Promise<Generation[]> {
    const first = await this.prisma.generation.findFirst({
      where: { batchId },
      select: { weekId: true },
    });
    if (!first) {
      throw new NotFoundException('Lancement de génération introuvable.');
    }

    // Verrou de la semaine : aucune modification à la main ne se glisse pendant la restauration
    return withWeekLock(this.prisma, first.weekId, async (tx) => {
      // Le worker verrouille sa demande le temps d'écrire : on attend qu'il ait fini, puis on voit
      // sa copie. À l'inverse, une demande annulée ici ne sera plus écrite.
      await tx.$queryRaw`
        SELECT id FROM generations WHERE batch_id = ${batchId} ORDER BY id FOR UPDATE`;
      await assertWeekNotCompleted(tx, first.weekId);

      // Les dernières écritures sont défaites en premier (une demande pas encore close d'abord)
      const rows = await tx.generation.findMany({
        where: { batchId },
        orderBy: [{ finishedAt: { sort: 'desc', nulls: 'first' } }, { id: 'desc' }],
      });
      if (!rows.some((row) => row.status === 'PENDING' || row.status === 'RUNNING')) {
        throw new ConflictException(GENERATION_NOTHING_TO_CANCEL_MESSAGE);
      }

      for (const row of rows) {
        if (row.snapshot !== null) {
          await restoreSnapshot(tx, row, row.snapshot);
        }
      }
      await tx.generation.updateMany({
        where: { batchId, status: { in: ['PENDING', 'RUNNING', 'DONE'] } },
        data: { status: 'CANCELLED', finishedAt: new Date(), snapshot: Prisma.DbNull },
      });

      const cancelled = await tx.generation.findMany({
        where: { batchId },
        orderBy: { id: 'asc' },
      });
      return cancelled.map(toGeneration);
    });
  }
}
