-- AlterTable
ALTER TABLE "teachings" ADD COLUMN "cm_requires_computers" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "td_requires_computers" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "tp_requires_computers" BOOLEAN NOT NULL DEFAULT true;
