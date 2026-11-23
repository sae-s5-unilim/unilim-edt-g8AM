-- AlterTable
ALTER TABLE "weeks" ADD COLUMN     "end_date" DATE,
ADD COLUMN     "start_date" DATE;

-- AlterTable
ALTER TABLE "years" ADD COLUMN     "start_date" DATE;

-- CreateTable
CREATE TABLE "holidays" (
    "id" SERIAL NOT NULL,
    "year_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "is_vacation" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "holidays_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "holidays_year_id_idx" ON "holidays"("year_id");

-- AddForeignKey
ALTER TABLE "holidays" ADD CONSTRAINT "holidays_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
