-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'SUPER_ADMIN';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "displayOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "featured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "slug" TEXT;

-- AlterTable
ALTER TABLE "RoomScene" ADD COLUMN     "defaultProduct" TEXT,
ADD COLUMN     "description" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "displayOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "featured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "imageHeight" INTEGER,
ADD COLUMN     "imageWidth" INTEGER,
ADD COLUMN     "slug" TEXT;

-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "digest" TEXT,
ADD COLUMN     "height" INTEGER,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'Image',
ADD COLUMN     "name" TEXT NOT NULL DEFAULT 'Uploaded image',
ADD COLUMN     "original" BYTEA,
ADD COLUMN     "originalMime" TEXT,
ADD COLUMN     "thumb" BYTEA,
ADD COLUMN     "width" INTEGER;

-- CreateTable
CREATE TABLE "RoomSceneVersion" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "roomId" TEXT NOT NULL,
    "authorId" TEXT,
    "state" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,

    CONSTRAINT "RoomSceneVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Attribute" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Attribute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "target" TEXT NOT NULL,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportJob" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT NOT NULL,
    "summary" JSONB NOT NULL,

    CONSTRAINT "ImportJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RoomSceneVersion_roomId_createdAt_idx" ON "RoomSceneVersion"("roomId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Attribute_kind_name_key" ON "Attribute"("kind", "name");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- CreateIndex
CREATE INDEX "ImportJob_createdAt_idx" ON "ImportJob"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

-- CreateIndex
CREATE INDEX "Product_published_featured_displayOrder_sku_idx" ON "Product"("published", "featured", "displayOrder", "sku");

-- CreateIndex
CREATE INDEX "Product_application_idx" ON "Product" USING GIN ("application");

-- CreateIndex
CREATE INDEX "Product_finish_color_idx" ON "Product"("finish", "color");

-- CreateIndex
CREATE UNIQUE INDEX "RoomScene_slug_key" ON "RoomScene"("slug");

-- CreateIndex
CREATE INDEX "RoomScene_published_featured_displayOrder_idx" ON "RoomScene"("published", "featured", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Media_digest_key" ON "Media"("digest");

-- CreateIndex
CREATE INDEX "Media_kind_createdAt_idx" ON "Media"("kind", "createdAt");

-- AddForeignKey
ALTER TABLE "RoomScene" ADD CONSTRAINT "RoomScene_defaultProduct_fkey" FOREIGN KEY ("defaultProduct") REFERENCES "Product"("sku") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomSceneVersion" ADD CONSTRAINT "RoomSceneVersion_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "RoomScene"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomSceneVersion" ADD CONSTRAINT "RoomSceneVersion_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportJob" ADD CONSTRAINT "ImportJob_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
