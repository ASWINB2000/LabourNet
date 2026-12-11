-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SpotCheckStatus" AS ENUM ('OPEN', 'PASSED', 'FAILED', 'MISSED', 'SKIPPED');

-- AlterTable
ALTER TABLE "FaceProfile" ADD COLUMN     "model" TEXT NOT NULL DEFAULT 'human-faceres-1024';

-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "parentJobId" TEXT,
ADD COLUMN     "shiftEnd" TEXT NOT NULL DEFAULT '17:00',
ADD COLUMN     "shiftStart" TEXT NOT NULL DEFAULT '08:00';

-- AlterTable
ALTER TABLE "PresenceCheck" ADD COLUMN     "approvalStatus" "ApprovalStatus",
ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "spotCheckId" TEXT;

-- AlterTable
ALTER TABLE "Worker" ADD COLUMN     "faceOptOut" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "SpotCheck" (
    "id" TEXT NOT NULL,
    "engagementId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "slot" INTEGER NOT NULL,
    "opensAt" TIMESTAMP(3) NOT NULL,
    "closesAt" TIMESTAMP(3) NOT NULL,
    "status" "SpotCheckStatus" NOT NULL DEFAULT 'OPEN',
    "workerIds" TEXT[],
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SpotCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FaceAttempt" (
    "id" TEXT NOT NULL,
    "engagementId" TEXT NOT NULL,
    "workerId" TEXT NOT NULL,
    "kind" "CheckKind" NOT NULL,
    "date" DATE NOT NULL,
    "spotCheckId" TEXT,
    "ok" BOOLEAN NOT NULL,
    "score" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FaceAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NoShowAlert" (
    "id" TEXT NOT NULL,
    "engagementId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "assigned" INTEGER NOT NULL,
    "missing" INTEGER NOT NULL,
    "replacementJobId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NoShowAlert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SpotCheck_status_closesAt_idx" ON "SpotCheck"("status", "closesAt");

-- CreateIndex
CREATE UNIQUE INDEX "SpotCheck_engagementId_date_slot_key" ON "SpotCheck"("engagementId", "date", "slot");

-- CreateIndex
CREATE INDEX "FaceAttempt_engagementId_workerId_date_kind_idx" ON "FaceAttempt"("engagementId", "workerId", "date", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "NoShowAlert_engagementId_date_key" ON "NoShowAlert"("engagementId", "date");

-- CreateIndex
CREATE INDEX "Job_parentJobId_idx" ON "Job"("parentJobId");

-- CreateIndex
CREATE INDEX "PresenceCheck_spotCheckId_idx" ON "PresenceCheck"("spotCheckId");

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_parentJobId_fkey" FOREIGN KEY ("parentJobId") REFERENCES "Job"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresenceCheck" ADD CONSTRAINT "PresenceCheck_spotCheckId_fkey" FOREIGN KEY ("spotCheckId") REFERENCES "SpotCheck"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpotCheck" ADD CONSTRAINT "SpotCheck_engagementId_fkey" FOREIGN KEY ("engagementId") REFERENCES "Engagement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FaceAttempt" ADD CONSTRAINT "FaceAttempt_engagementId_fkey" FOREIGN KEY ("engagementId") REFERENCES "Engagement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FaceAttempt" ADD CONSTRAINT "FaceAttempt_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "Worker"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NoShowAlert" ADD CONSTRAINT "NoShowAlert_engagementId_fkey" FOREIGN KEY ("engagementId") REFERENCES "Engagement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
