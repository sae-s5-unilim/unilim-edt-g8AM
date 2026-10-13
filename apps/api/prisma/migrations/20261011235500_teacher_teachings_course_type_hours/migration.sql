-- AlterTable
ALTER TABLE "teacher_teachings" DROP CONSTRAINT "teacher_teachings_pkey";

ALTER TABLE "teacher_teachings" ADD COLUMN "course_type" "course_type" NOT NULL,
ADD COLUMN "hours" DECIMAL(5,2);

ALTER TABLE "teacher_teachings" ADD CONSTRAINT "teacher_teachings_pkey" PRIMARY KEY ("teacher_id", "teaching_id", "course_type");

-- CheckConstraint
ALTER TABLE "teacher_teachings" ADD CONSTRAINT "teacher_teachings_hours_check" CHECK ("hours" IS NULL OR "hours" >= 0);
