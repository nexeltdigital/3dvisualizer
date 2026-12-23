BEGIN;
-- CreateEnum
CREATE TYPE "PlatformRole" AS ENUM ('SUPER_ADMIN', 'SUPPORT_ADMIN', 'FINANCE_ADMIN');

-- CreateEnum
CREATE TYPE "CompanyStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'ARCHIVED');

-- DropForeignKey
ALTER TABLE "Product" DROP CONSTRAINT "Product_brandId_fkey";

-- DropForeignKey
ALTER TABLE "Product" DROP CONSTRAINT "Product_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "Product" DROP CONSTRAINT "Product_collectionId_fkey";

-- DropForeignKey
ALTER TABLE "ProductTexture" DROP CONSTRAINT "ProductTexture_sku_fkey";

-- DropForeignKey
ALTER TABLE "RoomScene" DROP CONSTRAINT "RoomScene_defaultProduct_fkey";

-- DropForeignKey
ALTER TABLE "RoomScene" DROP CONSTRAINT "RoomScene_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "RoomSurface" DROP CONSTRAINT "RoomSurface_roomId_fkey";

-- DropForeignKey
ALTER TABLE "SurfaceMask" DROP CONSTRAINT "SurfaceMask_surfaceId_fkey";

-- DropForeignKey
ALTER TABLE "VisualizationSurface" DROP CONSTRAINT "VisualizationSurface_visualizationId_fkey";

-- DropForeignKey
ALTER TABLE "Favorite" DROP CONSTRAINT "Favorite_sku_fkey";

-- DropForeignKey
ALTER TABLE "Enquiry" DROP CONSTRAINT "Enquiry_sku_fkey";

-- DropForeignKey
ALTER TABLE "RoomSceneVersion" DROP CONSTRAINT "RoomSceneVersion_roomId_fkey";

-- DropIndex
DROP INDEX "Brand_name_key";

-- DropIndex
DROP INDEX "Category_name_key";

-- DropIndex
DROP INDEX "Collection_name_key";

-- DropIndex
DROP INDEX "RoomCategory_name_key";

-- DropIndex
DROP INDEX "Product_slug_key";

-- DropIndex
DROP INDEX "ProductTexture_sku_position_key";

-- DropIndex
DROP INDEX "RoomScene_slug_key";

-- DropIndex
DROP INDEX "RoomSurface_roomId_key_key";

-- DropIndex
DROP INDEX "SurfaceMask_surfaceId_kind_key";

-- DropIndex
DROP INDEX "Attribute_kind_name_key";

-- DropIndex
DROP INDEX "Media_digest_key";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "platformRole" "PlatformRole";

-- AlterTable
ALTER TABLE "Brand" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "Category" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "Collection" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "RoomCategory" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "Product" DROP CONSTRAINT "Product_pkey",
ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default',
ADD CONSTRAINT "Product_pkey" PRIMARY KEY ("tenantId", "sku");

-- AlterTable
ALTER TABLE "ProductTexture" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "RoomScene" DROP CONSTRAINT "RoomScene_pkey",
ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default',
ADD CONSTRAINT "RoomScene_pkey" PRIMARY KEY ("tenantId", "id");

-- AlterTable
ALTER TABLE "RoomSurface" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "SurfaceMask" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "Visualization" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "VisualizationSurface" DROP CONSTRAINT "VisualizationSurface_pkey",
ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default',
ADD CONSTRAINT "VisualizationSurface_pkey" PRIMARY KEY ("tenantId", "visualizationId", "surface");

-- AlterTable
ALTER TABLE "Favorite" DROP CONSTRAINT "Favorite_pkey",
ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default',
ADD CONSTRAINT "Favorite_pkey" PRIMARY KEY ("tenantId", "userId", "sku");

-- AlterTable
ALTER TABLE "Enquiry" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "ApplicationSetting" DROP CONSTRAINT "ApplicationSetting_pkey",
ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default',
ADD CONSTRAINT "ApplicationSetting_pkey" PRIMARY KEY ("tenantId", "key");

-- AlterTable
ALTER TABLE "RoomSceneVersion" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "Attribute" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "ImportJob" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- AlterTable
ALTER TABLE "Media" ADD COLUMN "tenantId" TEXT NOT NULL DEFAULT 'default';

-- CreateTable
CREATE TABLE "Tenant" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "profile" JSONB NOT NULL DEFAULT '{}',
    "status" "CompanyStatus" NOT NULL DEFAULT 'ACTIVE',
    "deleteAfter" TIMESTAMP(3),

    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TenantMember" (
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TenantMember_pkey" PRIMARY KEY ("tenantId","userId")
);

-- CreateTable
CREATE TABLE "CustomRole" (
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "permissions" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomRole_pkey" PRIMARY KEY ("tenantId","name")
);

-- CreateTable
CREATE TABLE "Invitation" (
    "tenantId" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformEvent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportGrant" (
    "id" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "SupportGrant_pkey" PRIMARY KEY ("id")
);

INSERT INTO "Tenant" ("id","slug","name","updatedAt") VALUES ('default','forma','Forma',CURRENT_TIMESTAMP);
INSERT INTO "TenantMember" ("tenantId","userId","role","updatedAt")
 SELECT 'default',"id",CASE "role" WHEN 'SUPER_ADMIN' THEN 'Company Owner' WHEN 'ADMIN' THEN 'Company Admin' ELSE 'Editor' END,CURRENT_TIMESTAMP FROM "User";
INSERT INTO "CustomRole" ("tenantId","name","permissions","updatedAt") VALUES
 ('default','Editor',ARRAY['view','products','rooms','media','create','edit','import','publish'],CURRENT_TIMESTAMP);
ALTER TABLE "Brand" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "Category" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "Collection" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "RoomCategory" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "Product" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "ProductTexture" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "RoomScene" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "RoomSurface" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "SurfaceMask" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "Visualization" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "VisualizationSurface" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "Favorite" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "Enquiry" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "ApplicationSetting" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "RoomSceneVersion" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "Attribute" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "AuditLog" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "ImportJob" ALTER COLUMN "tenantId" DROP DEFAULT;
ALTER TABLE "Media" ALTER COLUMN "tenantId" DROP DEFAULT;

-- CreateIndex
CREATE UNIQUE INDEX "Tenant_slug_key" ON "Tenant"("slug");

-- CreateIndex
CREATE INDEX "Tenant_status_createdAt_idx" ON "Tenant"("status", "createdAt");

-- CreateIndex
CREATE INDEX "TenantMember_userId_idx" ON "TenantMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_digest_key" ON "Invitation"("digest");

-- CreateIndex
CREATE INDEX "Invitation_tenantId_email_idx" ON "Invitation"("tenantId", "email");

-- CreateIndex
CREATE INDEX "PlatformEvent_tenantId_createdAt_idx" ON "PlatformEvent"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SupportGrant_digest_key" ON "SupportGrant"("digest");

-- CreateIndex
CREATE INDEX "SupportGrant_tenantId_actorId_idx" ON "SupportGrant"("tenantId", "actorId");

-- CreateIndex
CREATE INDEX "Brand_tenantId_idx" ON "Brand"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Brand_tenantId_name_key" ON "Brand"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Brand_tenantId_id_key" ON "Brand"("tenantId", "id");

-- CreateIndex
CREATE INDEX "Category_tenantId_idx" ON "Category"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Category_tenantId_name_key" ON "Category"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Category_tenantId_id_key" ON "Category"("tenantId", "id");

-- CreateIndex
CREATE INDEX "Collection_tenantId_idx" ON "Collection"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Collection_tenantId_name_key" ON "Collection"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Collection_tenantId_id_key" ON "Collection"("tenantId", "id");

-- CreateIndex
CREATE INDEX "RoomCategory_tenantId_idx" ON "RoomCategory"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "RoomCategory_tenantId_name_key" ON "RoomCategory"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "RoomCategory_tenantId_id_key" ON "RoomCategory"("tenantId", "id");

-- CreateIndex
CREATE INDEX "Product_tenantId_idx" ON "Product"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Product_tenantId_slug_key" ON "Product"("tenantId", "slug");

-- CreateIndex
CREATE INDEX "ProductTexture_tenantId_idx" ON "ProductTexture"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductTexture_tenantId_sku_position_key" ON "ProductTexture"("tenantId", "sku", "position");

-- CreateIndex
CREATE INDEX "RoomScene_tenantId_idx" ON "RoomScene"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "RoomScene_tenantId_slug_key" ON "RoomScene"("tenantId", "slug");

-- CreateIndex
CREATE INDEX "RoomSurface_tenantId_idx" ON "RoomSurface"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "RoomSurface_tenantId_roomId_key_key" ON "RoomSurface"("tenantId", "roomId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "RoomSurface_tenantId_id_key" ON "RoomSurface"("tenantId", "id");

-- CreateIndex
CREATE INDEX "SurfaceMask_tenantId_idx" ON "SurfaceMask"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "SurfaceMask_tenantId_surfaceId_kind_key" ON "SurfaceMask"("tenantId", "surfaceId", "kind");

-- CreateIndex
CREATE INDEX "Visualization_tenantId_idx" ON "Visualization"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Visualization_tenantId_id_key" ON "Visualization"("tenantId", "id");

-- CreateIndex
CREATE INDEX "VisualizationSurface_tenantId_idx" ON "VisualizationSurface"("tenantId");

-- CreateIndex
CREATE INDEX "Favorite_tenantId_idx" ON "Favorite"("tenantId");

-- CreateIndex
CREATE INDEX "Enquiry_tenantId_idx" ON "Enquiry"("tenantId");

-- CreateIndex
CREATE INDEX "ApplicationSetting_tenantId_idx" ON "ApplicationSetting"("tenantId");

-- CreateIndex
CREATE INDEX "RoomSceneVersion_tenantId_idx" ON "RoomSceneVersion"("tenantId");

-- CreateIndex
CREATE INDEX "Attribute_tenantId_idx" ON "Attribute"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Attribute_tenantId_kind_name_key" ON "Attribute"("tenantId", "kind", "name");

-- CreateIndex
CREATE INDEX "AuditLog_tenantId_idx" ON "AuditLog"("tenantId");

-- CreateIndex
CREATE INDEX "ImportJob_tenantId_idx" ON "ImportJob"("tenantId");

-- CreateIndex
CREATE INDEX "Media_tenantId_idx" ON "Media"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Media_tenantId_digest_key" ON "Media"("tenantId", "digest");

-- AddForeignKey
ALTER TABLE "Brand" ADD CONSTRAINT "Brand_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Collection" ADD CONSTRAINT "Collection_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomCategory" ADD CONSTRAINT "RoomCategory_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_tenantId_brandId_fkey" FOREIGN KEY ("tenantId", "brandId") REFERENCES "Brand"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_tenantId_categoryId_fkey" FOREIGN KEY ("tenantId", "categoryId") REFERENCES "Category"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_tenantId_collectionId_fkey" FOREIGN KEY ("tenantId", "collectionId") REFERENCES "Collection"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductTexture" ADD CONSTRAINT "ProductTexture_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductTexture" ADD CONSTRAINT "ProductTexture_tenantId_sku_fkey" FOREIGN KEY ("tenantId", "sku") REFERENCES "Product"("tenantId", "sku") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomScene" ADD CONSTRAINT "RoomScene_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomScene" ADD CONSTRAINT "RoomScene_tenantId_defaultProduct_fkey" FOREIGN KEY ("tenantId", "defaultProduct") REFERENCES "Product"("tenantId", "sku") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomScene" ADD CONSTRAINT "RoomScene_tenantId_categoryId_fkey" FOREIGN KEY ("tenantId", "categoryId") REFERENCES "RoomCategory"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomSurface" ADD CONSTRAINT "RoomSurface_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomSurface" ADD CONSTRAINT "RoomSurface_tenantId_roomId_fkey" FOREIGN KEY ("tenantId", "roomId") REFERENCES "RoomScene"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SurfaceMask" ADD CONSTRAINT "SurfaceMask_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SurfaceMask" ADD CONSTRAINT "SurfaceMask_tenantId_surfaceId_fkey" FOREIGN KEY ("tenantId", "surfaceId") REFERENCES "RoomSurface"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visualization" ADD CONSTRAINT "Visualization_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisualizationSurface" ADD CONSTRAINT "VisualizationSurface_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisualizationSurface" ADD CONSTRAINT "VisualizationSurface_tenantId_visualizationId_fkey" FOREIGN KEY ("tenantId", "visualizationId") REFERENCES "Visualization"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Favorite" ADD CONSTRAINT "Favorite_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Favorite" ADD CONSTRAINT "Favorite_tenantId_sku_fkey" FOREIGN KEY ("tenantId", "sku") REFERENCES "Product"("tenantId", "sku") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_tenantId_sku_fkey" FOREIGN KEY ("tenantId", "sku") REFERENCES "Product"("tenantId", "sku") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationSetting" ADD CONSTRAINT "ApplicationSetting_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomSceneVersion" ADD CONSTRAINT "RoomSceneVersion_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomSceneVersion" ADD CONSTRAINT "RoomSceneVersion_tenantId_roomId_fkey" FOREIGN KEY ("tenantId", "roomId") REFERENCES "RoomScene"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attribute" ADD CONSTRAINT "Attribute_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportJob" ADD CONSTRAINT "ImportJob_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Media" ADD CONSTRAINT "Media_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TenantMember" ADD CONSTRAINT "TenantMember_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TenantMember" ADD CONSTRAINT "TenantMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomRole" ADD CONSTRAINT "CustomRole_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatformEvent" ADD CONSTRAINT "PlatformEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatformEvent" ADD CONSTRAINT "PlatformEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportGrant" ADD CONSTRAINT "SupportGrant_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportGrant" ADD CONSTRAINT "SupportGrant_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Business queries run with restricted privileges even when development uses the local database owner.
DO $role$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='forma_workspace') THEN
   CREATE ROLE forma_workspace NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
 END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='forma_workspace' AND (rolsuper OR rolbypassrls OR rolcanlogin)) THEN
   RAISE EXCEPTION 'Unsafe forma_workspace role';
 END IF;
END $role$;
GRANT forma_workspace TO CURRENT_USER;
GRANT USAGE ON SCHEMA public TO forma_workspace;
GRANT SELECT ("id","email","active") ON TABLE "User" TO forma_workspace;
DO $policies$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['Brand','Category','Collection','RoomCategory','Product','ProductTexture','RoomScene','RoomSurface','SurfaceMask','Visualization','VisualizationSurface','Favorite','Enquiry','ApplicationSetting','RoomSceneVersion','Attribute','AuditLog','ImportJob','Media','TenantMember','CustomRole','Invitation'] LOOP
   EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
   EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
   EXECUTE format('CREATE POLICY tenant_boundary ON %I TO forma_workspace USING ("tenantId" = nullif(current_setting(''forma.tenant_id'',true),'''')) WITH CHECK ("tenantId" = nullif(current_setting(''forma.tenant_id'',true),''''))', t);
   EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO forma_workspace',t);
 END LOOP;
END $policies$;
REVOKE UPDATE,DELETE ON "AuditLog" FROM forma_workspace;
COMMIT;
