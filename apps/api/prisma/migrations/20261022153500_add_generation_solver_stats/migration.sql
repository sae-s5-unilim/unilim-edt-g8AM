-- AlterTable
ALTER TABLE "generations" ADD COLUMN IF NOT EXISTS "solver_status" TEXT,
ADD COLUMN IF NOT EXISTS "solver_status_label" TEXT,
ADD COLUMN IF NOT EXISTS "duration_seconds" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "objective_value" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "preference_scores" JSONB;
