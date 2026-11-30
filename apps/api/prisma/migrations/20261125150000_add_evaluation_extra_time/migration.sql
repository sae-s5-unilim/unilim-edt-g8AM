-- Tiers temps d'une évaluation : compris dans la durée ou ajouté, et durée saisie à la main.
-- Compris par défaut ; les évaluations déjà saisies passent à « ajouté », le comportement d'avant
-- ce champ, pour que leur réservation ne change pas.

-- AlterTable
ALTER TABLE "slots" ADD COLUMN "is_extra_time_included" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "extra_time_minutes" INTEGER;
ALTER TABLE "slots" ADD CONSTRAINT "slots_extra_time_minutes_check"
  CHECK ("extra_time_minutes" IS NULL OR "extra_time_minutes" > 0);
UPDATE "slots" SET "is_extra_time_included" = false WHERE "is_evaluation";

-- AlterTable
ALTER TABLE "timetable_entries" ADD COLUMN "is_extra_time_included" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "extra_time_minutes" INTEGER;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_extra_time_minutes_check"
  CHECK ("extra_time_minutes" IS NULL OR "extra_time_minutes" > 0);
UPDATE "timetable_entries" SET "is_extra_time_included" = false WHERE "is_evaluation";
