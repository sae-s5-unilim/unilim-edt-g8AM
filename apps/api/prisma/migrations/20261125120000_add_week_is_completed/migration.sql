-- Semaine réalisée : son emploi du temps ne se modifie plus
ALTER TABLE "weeks" ADD COLUMN "is_completed" BOOLEAN NOT NULL DEFAULT false;
