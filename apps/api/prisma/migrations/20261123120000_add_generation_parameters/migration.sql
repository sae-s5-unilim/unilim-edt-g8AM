-- Réglages numériques d'une demande de génération (ex. heures de CM maximum par jour)
ALTER TABLE "generations" ADD COLUMN "parameters" JSONB NOT NULL DEFAULT '{}';
