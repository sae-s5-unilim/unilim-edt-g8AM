-- AlterTable
ALTER TABLE "room_availabilities" ADD COLUMN     "series_id" TEXT;

-- AlterTable
ALTER TABLE "teacher_availabilities" ADD COLUMN     "recurrent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "series_id" TEXT;

-- CreateIndex
CREATE INDEX "room_availabilities_series_id_idx" ON "room_availabilities"("series_id");

-- CreateIndex
CREATE INDEX "teacher_availabilities_series_id_idx" ON "teacher_availabilities"("series_id");

-- 1. Matérialise les règles récurrentes de salles sans semaine
UPDATE "room_availabilities"
SET series_id = gen_random_uuid()::text,
    recurrent = true
WHERE week_id IS NULL;

INSERT INTO "room_availabilities" ("room_id", "year_id", "week_id", "kind", "weekday", "start_time", "end_time", "recurrent", "series_id")
SELECT
  ra.room_id,
  ra.year_id,
  w.id AS week_id,
  ra.kind,
  ra.weekday,
  ra.start_time,
  ra.end_time,
  true AS recurrent,
  ra.series_id
FROM "room_availabilities" ra
JOIN "weeks" w ON w.year_id = ra.year_id
WHERE ra.week_id IS NULL;

DELETE FROM "room_availabilities" WHERE week_id IS NULL;

-- 2. Marque comme récurrentes et associe un series_id aux règles de salle présentes sur toutes les semaines de l'année
UPDATE "room_availabilities" ra
SET recurrent = true,
    series_id = s.generated_series_id
FROM (
  SELECT
    ra.room_id,
    ra.year_id,
    ra.weekday,
    ra.start_time,
    ra.end_time,
    ra.kind,
    gen_random_uuid()::text AS generated_series_id
  FROM "room_availabilities" ra
  JOIN (
    SELECT year_id, count(*) AS total_weeks
    FROM "weeks"
    GROUP BY year_id
  ) yw ON yw.year_id = ra.year_id
  WHERE ra.week_id IS NOT NULL
  GROUP BY ra.room_id, ra.year_id, ra.weekday, ra.start_time, ra.end_time, ra.kind, yw.total_weeks
  HAVING count(DISTINCT ra.week_id) = yw.total_weeks AND yw.total_weeks > 0
     AND (bool_or(NOT ra.recurrent) OR bool_or(ra.series_id IS NULL) OR count(DISTINCT ra.series_id) > 1)
) s
WHERE ra.room_id = s.room_id
  AND ra.year_id = s.year_id
  AND ra.weekday = s.weekday
  AND ra.start_time = s.start_time
  AND ra.end_time = s.end_time
  AND ra.kind = s.kind;

-- 3. Consolide les règles récurrentes de salle déjà marquées sans série ou avec des séries incohérentes
UPDATE "room_availabilities" ra
SET series_id = s.generated_series_id
FROM (
  SELECT room_id, year_id, weekday, start_time, end_time, kind, gen_random_uuid()::text AS generated_series_id
  FROM "room_availabilities"
  WHERE recurrent = true
  GROUP BY room_id, year_id, weekday, start_time, end_time, kind
  HAVING count(DISTINCT series_id) > 1 OR bool_or(series_id IS NULL)
) s
WHERE ra.room_id = s.room_id
  AND ra.year_id = s.year_id
  AND ra.weekday = s.weekday
  AND ra.start_time = s.start_time
  AND ra.end_time = s.end_time
  AND ra.kind = s.kind
  AND ra.recurrent = true;

-- 4. Assigne un identifiant de série unique à chaque règle récurrente d'enseignant d'origine (week_id IS NULL)
UPDATE "teacher_availabilities"
SET series_id = gen_random_uuid()::text
WHERE week_id IS NULL;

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
  ta.series_id
FROM "teacher_availabilities" ta
JOIN "teachers" t ON t.id = ta.teacher_id
JOIN "weeks" w ON w.year_id = t.year_id
WHERE ta.week_id IS NULL;

-- Supprime les anciennes lignes d'enseignants sans semaine
DELETE FROM "teacher_availabilities" WHERE week_id IS NULL;

-- 5. Marque comme récurrentes les éventuelles règles d'enseignants présentes sur toutes les semaines de leur année
UPDATE "teacher_availabilities" ta
SET recurrent = true,
    series_id = s.generated_series_id
FROM (
  SELECT
    ta.teacher_id,
    ta.weekday,
    ta.start_time,
    ta.end_time,
    ta.kind,
    gen_random_uuid()::text AS generated_series_id
  FROM "teacher_availabilities" ta
  JOIN "teachers" t ON t.id = ta.teacher_id
  JOIN (
    SELECT year_id, count(*) AS total_weeks
    FROM "weeks"
    GROUP BY year_id
  ) yw ON yw.year_id = t.year_id
  WHERE ta.week_id IS NOT NULL
  GROUP BY ta.teacher_id, ta.weekday, ta.start_time, ta.end_time, ta.kind, yw.total_weeks
  HAVING count(DISTINCT ta.week_id) = yw.total_weeks AND yw.total_weeks > 0
     AND (bool_or(NOT ta.recurrent) OR bool_or(ta.series_id IS NULL) OR count(DISTINCT ta.series_id) > 1)
) s
WHERE ta.teacher_id = s.teacher_id
  AND ta.weekday = s.weekday
  AND ta.start_time = s.start_time
  AND ta.end_time = s.end_time
  AND ta.kind = s.kind;

-- 6. Consolide d'éventuelles règles récurrentes d'enseignants ayant des séries distinctes ou absentes
UPDATE "teacher_availabilities" ta
SET series_id = s.generated_series_id
FROM (
  SELECT teacher_id, weekday, start_time, end_time, kind, gen_random_uuid()::text AS generated_series_id
  FROM "teacher_availabilities"
  WHERE recurrent = true
  GROUP BY teacher_id, weekday, start_time, end_time, kind
  HAVING count(DISTINCT series_id) > 1 OR bool_or(series_id IS NULL)
) s
WHERE ta.teacher_id = s.teacher_id
  AND ta.weekday = s.weekday
  AND ta.start_time = s.start_time
  AND ta.end_time = s.end_time
  AND ta.kind = s.kind
  AND ta.recurrent = true;
