-- Report d'un cours en attente vers une autre semaine : la référence pointe vers sa copie.
-- Supprimer la copie remet le champ à NULL et dégèle la référence.
ALTER TABLE "timetable_entries" ADD COLUMN "postponed_to_id" INTEGER;

CREATE UNIQUE INDEX "timetable_entries_postponed_to_id_key" ON "timetable_entries"("postponed_to_id");

ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_postponed_to_id_fkey" FOREIGN KEY ("postponed_to_id") REFERENCES "timetable_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Une ligne ne peut pas être sa propre copie
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_postponed_not_self" CHECK ("postponed_to_id" IS NULL OR "postponed_to_id" <> "id");
