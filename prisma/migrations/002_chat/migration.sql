-- CreateTable
CREATE TABLE "Visit" (
    "uid" TEXT NOT NULL,
    "rid" TEXT NOT NULL,
    "seen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Visit_pkey" PRIMARY KEY ("uid","rid")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" SERIAL NOT NULL,
    "rid" TEXT NOT NULL,
    "uid" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "reply" INTEGER,
    "shared" TEXT,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "edited" TIMESTAMP(3),

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reaction" (
    "mid" INTEGER NOT NULL,
    "uid" TEXT NOT NULL,
    "emoji" TEXT NOT NULL,

    CONSTRAINT "Reaction_pkey" PRIMARY KEY ("mid","uid","emoji")
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" SERIAL NOT NULL,
    "uid" TEXT NOT NULL,
    "sid" TEXT NOT NULL,
    "rid" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "created" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Visit_rid_idx" ON "Visit"("rid");

-- CreateIndex
CREATE INDEX "Message_rid_id_idx" ON "Message"("rid", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Message_uid_rid_nonce_key" ON "Message"("uid", "rid", "nonce");

-- CreateIndex
CREATE INDEX "Alert_uid_sid_id_idx" ON "Alert"("uid", "sid", "id");

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_uid_fkey" FOREIGN KEY ("uid") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_rid_fkey" FOREIGN KEY ("rid") REFERENCES "Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_rid_fkey" FOREIGN KEY ("rid") REFERENCES "Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_uid_fkey" FOREIGN KEY ("uid") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reaction" ADD CONSTRAINT "Reaction_mid_fkey" FOREIGN KEY ("mid") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_uid_fkey" FOREIGN KEY ("uid") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

