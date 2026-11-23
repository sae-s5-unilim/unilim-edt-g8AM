-- Pause déjeuner souple (#232) : une durée minimale dans une fenêtre (1 h entre 12:00 et 14:00).
ALTER TABLE "years" ADD COLUMN     "lunch_minutes" INTEGER NOT NULL DEFAULT 60,
ALTER COLUMN "lunch_end_time" SET DEFAULT '14:00:00'::time,
ALTER COLUMN "lunch_start_time" SET DEFAULT '12:00:00'::time;

-- Les années de la migration précédente passent à la fenêtre par défaut, 12:00-14:00.
UPDATE "years" SET "lunch_end_time" = '14:00:00'::time
 WHERE "lunch_start_time" = '12:00:00'::time AND "lunch_end_time" = '13:30:00'::time;

-- La durée tient dans la fenêtre.
ALTER TABLE "years" ADD CONSTRAINT "years_lunch_minutes_in_window" CHECK (
  "lunch_minutes" > 0
  AND "lunch_minutes" <= EXTRACT(EPOCH FROM ("lunch_end_time" - "lunch_start_time")) / 60
);
