BEGIN;
CREATE TABLE "MasterSetting" (
 "key" TEXT PRIMARY KEY,
 "value" JSONB NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
GRANT SELECT ON "MasterSetting" TO forma_workspace;
ALTER TABLE "PlatformEvent" ADD COLUMN "requestId" TEXT DEFAULT gen_random_uuid()::text;
ALTER TABLE "AuditLog" ADD COLUMN "requestId" TEXT DEFAULT gen_random_uuid()::text;
COMMIT;
