-- CreateEnum
CREATE TYPE "generation_status" AS ENUM ('pending', 'running', 'done', 'failed');

-- CreateTable
CREATE TABLE "generations" (
    "id" SERIAL NOT NULL,
    "week_id" INTEGER NOT NULL,
    "promotion_id" INTEGER NOT NULL,
    "from_scratch" BOOLEAN NOT NULL DEFAULT true,
    "constraints" JSONB NOT NULL,
    "status" "generation_status" NOT NULL DEFAULT 'pending',
    "errors" JSONB,
    "placed_count" INTEGER,
    "failure_reason" TEXT,
    "requested_by_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "generations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "generations_status_created_at_idx" ON "generations"("status", "created_at");

-- AddForeignKey
ALTER TABLE "generations" ADD CONSTRAINT "generations_week_id_fkey" FOREIGN KEY ("week_id") REFERENCES "weeks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generations" ADD CONSTRAINT "generations_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generations" ADD CONSTRAINT "generations_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
