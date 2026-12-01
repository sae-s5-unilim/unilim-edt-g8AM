-- Enseignement sur toute l'année d'une promotion (EE1A pour BUT1)
ALTER TABLE "teachings" ADD COLUMN "promotion_id" INTEGER;

ALTER TABLE "teachings" ADD CONSTRAINT "teachings_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CheckConstraint : un semestre ou toute l'année d'une promotion, pas les deux
ALTER TABLE "teachings" ADD CONSTRAINT "teachings_period_or_promotion_check" CHECK (
  "period_id" IS NULL OR "promotion_id" IS NULL
);

-- Un enseignement sans période dont tous les créneaux visent une seule promotion lui est rattaché
UPDATE "teachings" AS t
SET "promotion_id" = audience."promotion_id"
FROM (
  SELECT s."teaching_id", MIN(COALESCE(s."promotion_id", g."promotion_id", sg_group."promotion_id")) AS "promotion_id"
  FROM "slots" AS s
  LEFT JOIN "groups" AS g ON g."id" = s."group_id"
  LEFT JOIN "subgroups" AS sg ON sg."id" = s."subgroup_id"
  LEFT JOIN "groups" AS sg_group ON sg_group."id" = sg."group_id"
  GROUP BY s."teaching_id"
  HAVING COUNT(DISTINCT COALESCE(s."promotion_id", g."promotion_id", sg_group."promotion_id")) = 1
) AS audience
WHERE t."id" = audience."teaching_id"
  AND t."period_id" IS NULL;
