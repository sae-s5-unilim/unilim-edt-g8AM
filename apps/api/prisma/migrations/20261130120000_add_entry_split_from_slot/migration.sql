-- TP issus du découpage d'un TD en autonomie : lien vers le créneau prévisionnel du TD
ALTER TABLE "timetable_entries" ADD COLUMN "split_from_slot_id" INTEGER;

CREATE INDEX "timetable_entries_split_from_slot_id_idx" ON "timetable_entries"("split_from_slot_id");

ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_split_from_slot_id_fkey" FOREIGN KEY ("split_from_slot_id") REFERENCES "slots"("id") ON DELETE CASCADE ON UPDATE CASCADE;
