-- CreateEnum
CREATE TYPE "role" AS ENUM ('admin', 'supervisor', 'viewer');

-- CreateEnum
CREATE TYPE "periodicity" AS ENUM ('semester', 'trimester');

-- CreateEnum
CREATE TYPE "course_type" AS ENUM ('CM', 'TD', 'TP', 'SAE');

-- CreateEnum
CREATE TYPE "availability_kind" AS ENUM ('available', 'unavailable');

-- CreateEnum
CREATE TYPE "weekday" AS ENUM ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "acronym" VARCHAR(3) NOT NULL,
    "role" "role" NOT NULL,
    "temporary_password_hash" TEXT,
    "password_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "years" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "periodicity" "periodicity" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periods" (
    "id" SERIAL NOT NULL,
    "year_id" INTEGER NOT NULL,
    "number" INTEGER NOT NULL,

    CONSTRAINT "periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weeks" (
    "id" SERIAL NOT NULL,
    "year_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "weeks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alerts" (
    "id" SERIAL NOT NULL,
    "year_id" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotions" (
    "id" SERIAL NOT NULL,
    "year_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promotion_periods" (
    "promotion_id" INTEGER NOT NULL,
    "period_id" INTEGER NOT NULL,

    CONSTRAINT "promotion_periods_pkey" PRIMARY KEY ("promotion_id","period_id")
);

-- CreateTable
CREATE TABLE "groups" (
    "id" SERIAL NOT NULL,
    "promotion_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subgroups" (
    "id" SERIAL NOT NULL,
    "group_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "students_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subgroups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teachers" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "year_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teachers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teachings" (
    "id" SERIAL NOT NULL,
    "year_id" INTEGER NOT NULL,
    "period_id" INTEGER,
    "title" TEXT NOT NULL,
    "apogee_code" VARCHAR(10) NOT NULL,
    "cm_hours_initial" DECIMAL(5,2) NOT NULL,
    "cm_hours_continued" DECIMAL(5,2),
    "td_hours_initial" DECIMAL(5,2) NOT NULL,
    "td_hours_continued" DECIMAL(5,2),
    "tp_hours_initial" DECIMAL(5,2) NOT NULL,
    "tp_hours_continued" DECIMAL(5,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teachings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_teachings" (
    "teacher_id" INTEGER NOT NULL,
    "teaching_id" INTEGER NOT NULL,

    CONSTRAINT "teacher_teachings_pkey" PRIMARY KEY ("teacher_id","teaching_id")
);

-- CreateTable
CREATE TABLE "rooms" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "seat_capacity" INTEGER NOT NULL,
    "computer_capacity" INTEGER NOT NULL,
    "exam_capacity" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teaching_rooms" (
    "teaching_id" INTEGER NOT NULL,
    "room_id" INTEGER NOT NULL,
    "course_type" "course_type" NOT NULL,

    CONSTRAINT "teaching_rooms_pkey" PRIMARY KEY ("teaching_id","room_id","course_type")
);

-- CreateTable
CREATE TABLE "room_availabilities" (
    "id" SERIAL NOT NULL,
    "room_id" INTEGER NOT NULL,
    "year_id" INTEGER NOT NULL,
    "week_id" INTEGER,
    "kind" "availability_kind" NOT NULL DEFAULT 'unavailable',
    "weekday" "weekday" NOT NULL,
    "start_time" TIME(0) NOT NULL,
    "end_time" TIME(0) NOT NULL,

    CONSTRAINT "room_availabilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_availabilities" (
    "id" SERIAL NOT NULL,
    "teacher_id" INTEGER NOT NULL,
    "week_id" INTEGER,
    "kind" "availability_kind" NOT NULL DEFAULT 'unavailable',
    "weekday" "weekday" NOT NULL,
    "start_time" TIME(0) NOT NULL,
    "end_time" TIME(0) NOT NULL,

    CONSTRAINT "teacher_availabilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "slots" (
    "id" SERIAL NOT NULL,
    "week_id" INTEGER NOT NULL,
    "teaching_id" INTEGER NOT NULL,
    "course_type" "course_type" NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "promotion_id" INTEGER,
    "group_id" INTEGER,
    "subgroup_id" INTEGER,
    "substitute_teacher_id" INTEGER,
    "is_neutralized" BOOLEAN NOT NULL DEFAULT false,
    "is_evaluation" BOOLEAN NOT NULL DEFAULT false,
    "is_replaced" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "slot_teachers" (
    "slot_id" INTEGER NOT NULL,
    "teacher_id" INTEGER NOT NULL,

    CONSTRAINT "slot_teachers_pkey" PRIMARY KEY ("slot_id","teacher_id")
);

-- CreateTable
CREATE TABLE "timetable_entries" (
    "id" SERIAL NOT NULL,
    "week_id" INTEGER NOT NULL,
    "slot_id" INTEGER,
    "teaching_id" INTEGER NOT NULL,
    "course_type" "course_type" NOT NULL,
    "promotion_id" INTEGER NOT NULL,
    "group_id" INTEGER,
    "subgroup_id" INTEGER,
    "weekday" "weekday",
    "start_time" TIME(0),
    "duration_minutes" INTEGER NOT NULL,
    "is_neutralized" BOOLEAN NOT NULL DEFAULT false,
    "is_evaluation" BOOLEAN NOT NULL DEFAULT false,
    "is_replaced" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timetable_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timetable_entry_rooms" (
    "timetable_entry_id" INTEGER NOT NULL,
    "room_id" INTEGER NOT NULL,

    CONSTRAINT "timetable_entry_rooms_pkey" PRIMARY KEY ("timetable_entry_id","room_id")
);

-- CreateTable
CREATE TABLE "timetable_entry_teachers" (
    "timetable_entry_id" INTEGER NOT NULL,
    "teacher_id" INTEGER NOT NULL,

    CONSTRAINT "timetable_entry_teachers_pkey" PRIMARY KEY ("timetable_entry_id","teacher_id")
);

-- CreateTable
CREATE TABLE "course_type_styles" (
    "course_type" "course_type" NOT NULL,
    "name" TEXT NOT NULL,
    "color" VARCHAR(7) NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "course_type_styles_pkey" PRIMARY KEY ("course_type")
);

-- CreateTable
CREATE TABLE "labels" (
    "id" SERIAL NOT NULL,
    "original_name" TEXT NOT NULL,
    "custom_name" TEXT,

    CONSTRAINT "labels_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_acronym_key" ON "users"("acronym");

-- CreateIndex
CREATE UNIQUE INDEX "years_name_periodicity_key" ON "years"("name", "periodicity");

-- CreateIndex
CREATE UNIQUE INDEX "periods_year_id_number_key" ON "periods"("year_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "weeks_year_id_number_key" ON "weeks"("year_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "promotions_year_id_name_key" ON "promotions"("year_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "groups_promotion_id_name_key" ON "groups"("promotion_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "subgroups_group_id_name_key" ON "subgroups"("group_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "teachers_user_id_year_id_key" ON "teachers"("user_id", "year_id");

-- CreateIndex
CREATE UNIQUE INDEX "teachings_year_id_apogee_code_key" ON "teachings"("year_id", "apogee_code");

-- CreateIndex
CREATE UNIQUE INDEX "rooms_name_key" ON "rooms"("name");

-- CreateIndex
CREATE INDEX "room_availabilities_room_id_year_id_idx" ON "room_availabilities"("room_id", "year_id");

-- CreateIndex
CREATE INDEX "teacher_availabilities_teacher_id_idx" ON "teacher_availabilities"("teacher_id");

-- CreateIndex
CREATE INDEX "slots_week_id_idx" ON "slots"("week_id");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_entries_slot_id_key" ON "timetable_entries"("slot_id");

-- CreateIndex
CREATE INDEX "timetable_entries_week_id_promotion_id_idx" ON "timetable_entries"("week_id", "promotion_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_type_styles_position_key" ON "course_type_styles"("position");

-- CreateIndex
CREATE UNIQUE INDEX "labels_original_name_key" ON "labels"("original_name");

-- AddForeignKey
ALTER TABLE "periods" ADD CONSTRAINT "periods_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weeks" ADD CONSTRAINT "weeks_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_periods" ADD CONSTRAINT "promotion_periods_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promotion_periods" ADD CONSTRAINT "promotion_periods_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "groups" ADD CONSTRAINT "groups_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subgroups" ADD CONSTRAINT "subgroups_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teachings" ADD CONSTRAINT "teachings_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teachings" ADD CONSTRAINT "teachings_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "periods"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_teachings" ADD CONSTRAINT "teacher_teachings_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_teachings" ADD CONSTRAINT "teacher_teachings_teaching_id_fkey" FOREIGN KEY ("teaching_id") REFERENCES "teachings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teaching_rooms" ADD CONSTRAINT "teaching_rooms_teaching_id_fkey" FOREIGN KEY ("teaching_id") REFERENCES "teachings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teaching_rooms" ADD CONSTRAINT "teaching_rooms_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_availabilities" ADD CONSTRAINT "room_availabilities_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_availabilities" ADD CONSTRAINT "room_availabilities_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_availabilities" ADD CONSTRAINT "room_availabilities_week_id_fkey" FOREIGN KEY ("week_id") REFERENCES "weeks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_week_id_fkey" FOREIGN KEY ("week_id") REFERENCES "weeks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slots" ADD CONSTRAINT "slots_week_id_fkey" FOREIGN KEY ("week_id") REFERENCES "weeks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slots" ADD CONSTRAINT "slots_teaching_id_fkey" FOREIGN KEY ("teaching_id") REFERENCES "teachings"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slots" ADD CONSTRAINT "slots_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slots" ADD CONSTRAINT "slots_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slots" ADD CONSTRAINT "slots_subgroup_id_fkey" FOREIGN KEY ("subgroup_id") REFERENCES "subgroups"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slots" ADD CONSTRAINT "slots_substitute_teacher_id_fkey" FOREIGN KEY ("substitute_teacher_id") REFERENCES "teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slot_teachers" ADD CONSTRAINT "slot_teachers_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "slots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slot_teachers" ADD CONSTRAINT "slot_teachers_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_week_id_fkey" FOREIGN KEY ("week_id") REFERENCES "weeks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "slots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_teaching_id_fkey" FOREIGN KEY ("teaching_id") REFERENCES "teachings"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_subgroup_id_fkey" FOREIGN KEY ("subgroup_id") REFERENCES "subgroups"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entry_rooms" ADD CONSTRAINT "timetable_entry_rooms_timetable_entry_id_fkey" FOREIGN KEY ("timetable_entry_id") REFERENCES "timetable_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entry_rooms" ADD CONSTRAINT "timetable_entry_rooms_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entry_teachers" ADD CONSTRAINT "timetable_entry_teachers_timetable_entry_id_fkey" FOREIGN KEY ("timetable_entry_id") REFERENCES "timetable_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entry_teachers" ADD CONSTRAINT "timetable_entry_teachers_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Contraintes de cohérence que Prisma ne sait pas exprimer (ajoutées à la main)
-- ---------------------------------------------------------------------------

ALTER TABLE "periods" ADD CONSTRAINT "periods_number_positive" CHECK ("number" >= 1);
ALTER TABLE "weeks" ADD CONSTRAINT "weeks_number_positive" CHECK ("number" >= 1);
ALTER TABLE "subgroups" ADD CONSTRAINT "subgroups_students_count_positive" CHECK ("students_count" >= 0);

ALTER TABLE "rooms" ADD CONSTRAINT "rooms_capacities_positive"
  CHECK ("seat_capacity" >= 0 AND "computer_capacity" >= 0 AND "exam_capacity" >= 0);

ALTER TABLE "teachings" ADD CONSTRAINT "teachings_hours_positive" CHECK (
  "cm_hours_initial" >= 0 AND "td_hours_initial" >= 0 AND "tp_hours_initial" >= 0
  AND COALESCE("cm_hours_continued", 0) >= 0
  AND COALESCE("td_hours_continued", 0) >= 0
  AND COALESCE("tp_hours_continued", 0) >= 0
);

-- Une plage de disponibilité ou d'indisponibilité commence avant de finir.
ALTER TABLE "room_availabilities" ADD CONSTRAINT "room_availabilities_valid_range"
  CHECK ("start_time" < "end_time");
ALTER TABLE "teacher_availabilities" ADD CONSTRAINT "teacher_availabilities_valid_range"
  CHECK ("start_time" < "end_time");

-- Un créneau prévisionnel vise exactement un public : une promotion, un groupe ou un sous-groupe.
ALTER TABLE "slots" ADD CONSTRAINT "slots_single_audience"
  CHECK (num_nonnulls("promotion_id", "group_id", "subgroup_id") = 1);
ALTER TABLE "slots" ADD CONSTRAINT "slots_duration_positive" CHECK ("duration_minutes" > 0);

-- Un cours est soit placé (jour et heure), soit pas encore placé (ni jour ni heure).
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_placed_consistently"
  CHECK (("weekday" IS NULL) = ("start_time" IS NULL));
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_duration_positive"
  CHECK ("duration_minutes" > 0);
-- Un cours vise sa promotion, et au plus un groupe OU un sous-groupe de celle-ci.
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_group_or_subgroup"
  CHECK (num_nonnulls("group_id", "subgroup_id") <= 1);

ALTER TABLE "course_type_styles" ADD CONSTRAINT "course_type_styles_color_hex"
  CHECK ("color" ~ '^#[0-9A-Fa-f]{6}$');
