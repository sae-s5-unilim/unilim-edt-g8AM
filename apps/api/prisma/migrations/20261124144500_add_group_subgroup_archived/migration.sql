-- AlterTable
ALTER TABLE "groups" ADD COLUMN "archived" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "subgroups" ADD COLUMN "archived" BOOLEAN NOT NULL DEFAULT false;
