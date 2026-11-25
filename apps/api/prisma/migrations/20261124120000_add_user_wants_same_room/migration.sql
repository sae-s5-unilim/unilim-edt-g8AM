-- Souhaite rester dans la même salle entre deux cours (préférence « Même salle pour un enseignant »)
ALTER TABLE "users" ADD COLUMN "wants_same_room" BOOLEAN NOT NULL DEFAULT false;
