-- AlterTable
ALTER TABLE "years" ADD COLUMN     "lunch_end_time" TIME(0) NOT NULL DEFAULT '13:30:00'::time,
ADD COLUMN     "lunch_start_time" TIME(0) NOT NULL DEFAULT '12:00:00'::time;

-- La pause déjeuner commence avant de finir (#232).
ALTER TABLE "years" ADD CONSTRAINT "years_lunch_break_order" CHECK ("lunch_start_time" < "lunch_end_time");
