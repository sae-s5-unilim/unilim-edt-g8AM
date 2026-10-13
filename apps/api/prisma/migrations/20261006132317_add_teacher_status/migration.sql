-- CreateEnum
CREATE TYPE "TeacherStatus" AS ENUM ('RESEARCHER', 'CONTRACTOR', 'STAFF', 'OTHER');

-- AlterTable
ALTER TABLE "teachers" ADD COLUMN     "status" "TeacherStatus";
