-- CreateEnum
CREATE TYPE "availability_nature" AS ENUM ('strict', 'flexible');

-- AlterTable
ALTER TABLE "room_availabilities" ADD COLUMN     "nature" "availability_nature" NOT NULL DEFAULT 'strict';

-- AlterTable
ALTER TABLE "teacher_availabilities" ADD COLUMN     "nature" "availability_nature" NOT NULL DEFAULT 'strict';
