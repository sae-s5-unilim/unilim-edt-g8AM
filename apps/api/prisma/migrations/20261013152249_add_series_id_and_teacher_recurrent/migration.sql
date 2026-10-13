-- AlterTable
ALTER TABLE "room_availabilities" ADD COLUMN     "series_id" TEXT;

-- AlterTable
ALTER TABLE "teacher_availabilities" ADD COLUMN     "recurrent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "series_id" TEXT;

-- CreateIndex
CREATE INDEX "room_availabilities_series_id_idx" ON "room_availabilities"("series_id");

-- CreateIndex
CREATE INDEX "teacher_availabilities_series_id_idx" ON "teacher_availabilities"("series_id");

-- Backfill room_availabilities series_id pour les règles récurrentes existantes
UPDATE "room_availabilities" ra
SET series_id = s.generated_series_id
FROM (
  SELECT room_id, year_id, weekday, start_time, end_time, kind, gen_random_uuid()::text AS generated_series_id
  FROM "room_availabilities"
  WHERE recurrent = true AND series_id IS NULL
  GROUP BY room_id, year_id, weekday, start_time, end_time, kind
) s
WHERE ra.room_id = s.room_id
  AND ra.year_id = s.year_id
  AND ra.weekday = s.weekday
  AND ra.start_time = s.start_time
  AND ra.end_time = s.end_time
  AND ra.kind = s.kind
  AND ra.recurrent = true
  AND ra.series_id IS NULL;

-- Matérialise les règles récurrentes d'enseignants (week_id IS NULL) pour chaque semaine de leur année
INSERT INTO "teacher_availabilities" ("teacher_id", "week_id", "kind", "weekday", "start_time", "end_time", "recurrent", "series_id")
SELECT
  ta.teacher_id,
  w.id AS week_id,
  ta.kind,
  ta.weekday,
  ta.start_time,
  ta.end_time,
  true AS recurrent,
  gen_random_uuid()::text AS series_id
FROM "teacher_availabilities" ta
JOIN "teachers" t ON t.id = ta.teacher_id
JOIN "weeks" w ON w.year_id = t.year_id
WHERE ta.week_id IS NULL;

-- Supprime les anciennes lignes sans semaine
DELETE FROM "teacher_availabilities" WHERE week_id IS NULL;
