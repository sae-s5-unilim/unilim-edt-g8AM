-- Annulation d'une génération : nouvel état, lancement commun aux demandes d'un même clic, et copie
-- des cours d'avant l'écriture du résultat pour tout remettre comme avant.
ALTER TYPE "generation_status" ADD VALUE 'cancelled';

ALTER TABLE "generations" ADD COLUMN "batch_id" TEXT;
ALTER TABLE "generations" ADD COLUMN "snapshot" JSONB;

CREATE INDEX "generations_batch_id_idx" ON "generations"("batch_id");
