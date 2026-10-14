-- AlterTable
ALTER TABLE "slots" ADD COLUMN     "is_autonomous" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "timetable_entries" ADD COLUMN     "is_autonomous" BOOLEAN NOT NULL DEFAULT false;
