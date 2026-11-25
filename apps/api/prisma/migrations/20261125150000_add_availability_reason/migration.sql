-- Motif facultatif d'une indisponibilité (salles et enseignants)
ALTER TABLE "room_availabilities" ADD COLUMN "reason" TEXT;
ALTER TABLE "teacher_availabilities" ADD COLUMN "reason" TEXT;
