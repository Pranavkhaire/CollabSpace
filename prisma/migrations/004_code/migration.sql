-- CreateTable
CREATE TABLE "Run" (
    "id" SERIAL NOT NULL,
    "rid" TEXT NOT NULL,
    "uid" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "output" TEXT NOT NULL DEFAULT '',
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Run_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Run_rid_id_idx" ON "Run"("rid", "id");

-- AddForeignKey
ALTER TABLE "Run" ADD CONSTRAINT "Run_rid_fkey" FOREIGN KEY ("rid") REFERENCES "Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

