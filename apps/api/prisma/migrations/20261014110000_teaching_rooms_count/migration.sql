-- AlterTable
ALTER TABLE "teachings" ADD COLUMN "cm_rooms_count" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "td_rooms_count" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "tp_rooms_count" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "sae_rooms_count" INTEGER NOT NULL DEFAULT 1;

-- CheckConstraint
ALTER TABLE "teachings" ADD CONSTRAINT "teachings_rooms_count_check" CHECK (
  "cm_rooms_count" >= 1
  AND "td_rooms_count" >= 1
  AND "tp_rooms_count" >= 1
  AND "sae_rooms_count" >= 1
);
