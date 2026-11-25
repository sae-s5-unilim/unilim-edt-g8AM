-- Semaine réalisée : son emploi du temps ne se modifie plus (#547)
ALTER TABLE "weeks" ADD COLUMN "is_completed" BOOLEAN NOT NULL DEFAULT false;
