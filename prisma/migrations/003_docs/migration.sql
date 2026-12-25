-- AlterTable
ALTER TABLE "Resource" ADD COLUMN     "state" BYTEA;

-- CreateTable
CREATE TABLE "Version" (
    "id" TEXT NOT NULL,
    "rid" TEXT NOT NULL,
    "uid" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Version_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Version_rid_created_idx" ON "Version"("rid", "created");

-- AddForeignKey
ALTER TABLE "Version" ADD CONSTRAINT "Version_rid_fkey" FOREIGN KEY ("rid") REFERENCES "Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

