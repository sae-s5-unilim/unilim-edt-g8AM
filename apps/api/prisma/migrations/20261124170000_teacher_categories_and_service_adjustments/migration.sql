-- Catégories de personnel paramétrables (heures dues et plafonds du solveur), à la place de la liste
-- figée des statuts, et ajustements d'heures dues commentés pour chaque enseignant.

-- CreateTable
CREATE TABLE "teacher_categories" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "due_hours" DECIMAL(6,1),
    "weekly_max_hours" INTEGER NOT NULL,
    "daily_max_hours" INTEGER NOT NULL,
    "max_consecutive_courses" INTEGER NOT NULL,
    "group_days" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teacher_categories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "teacher_categories_name_key" ON "teacher_categories"("name");

-- Catégories de départ. Les plafonds reprennent ceux que le solveur appliquait aux anciens statuts :
-- poste (35 h, 7 h, 3), chercheur (15 h, 4 h, 2), intervenant ou vacataire (20 h, 6 h, 3, jours
-- regroupés).
INSERT INTO "teacher_categories" ("name", "due_hours", "weekly_max_hours", "daily_max_hours", "max_consecutive_courses", "group_days", "updated_at") VALUES
    ('Enseignant', 396, 35, 7, 3, false, CURRENT_TIMESTAMP),
    ('Enseignant-chercheur', 184, 15, 4, 2, false, CURRENT_TIMESTAMP),
    ('Vacataire', NULL, 20, 6, 3, true, CURRENT_TIMESTAMP);

-- AlterTable
ALTER TABLE "teachers" ADD COLUMN "category_id" INTEGER;

-- Reprise des anciens statuts : poste → Enseignant, chercheur → Enseignant-chercheur,
-- intervenant → Vacataire ; « autre » ou vide → aucune catégorie.
UPDATE "teachers" AS t
SET "category_id" = c."id"
FROM "teacher_categories" AS c
WHERE (t."status" = 'STAFF' AND c."name" = 'Enseignant')
   OR (t."status" = 'RESEARCHER' AND c."name" = 'Enseignant-chercheur')
   OR (t."status" = 'CONTRACTOR' AND c."name" = 'Vacataire');

-- AlterTable
ALTER TABLE "teachers" DROP COLUMN "status";

-- DropEnum
DROP TYPE "TeacherStatus";

-- AddForeignKey
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "teacher_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "service_adjustments" (
    "id" SERIAL NOT NULL,
    "teacher_id" INTEGER NOT NULL,
    "hours" DECIMAL(6,1) NOT NULL,
    "comment" TEXT NOT NULL,
    "author_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    "deleted_by_id" INTEGER,
    "deletion_comment" TEXT,

    CONSTRAINT "service_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "service_adjustments_teacher_id_idx" ON "service_adjustments"("teacher_id");

-- AddForeignKey
ALTER TABLE "service_adjustments" ADD CONSTRAINT "service_adjustments_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_adjustments" ADD CONSTRAINT "service_adjustments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_adjustments" ADD CONSTRAINT "service_adjustments_deleted_by_id_fkey" FOREIGN KEY ("deleted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
