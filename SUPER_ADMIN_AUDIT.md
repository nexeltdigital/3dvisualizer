# Master panel audit · 18 December 2026

Before implementation the repository contains a Next.js 16 App Router server with Auth.js credentials, a PostgreSQL 17 Prisma schema and three migrations. The current local database contains one company, 19 rooms, 21 surfaces and 20 products. No plan, agreement, usage or payment system is active. The earlier roadmap describes those as future modules.

## Entry points and trust boundaries

- /super-admin loads Platform.tsx. Dashboard, Companies, Workspace usage, Platform users and Audit logs expose a directory, counts, CSV, owner invitations, account state, platform roles and support sessions. The shared platform POST handler checks platform role. Support grants are read-only with a 15-minute expiry.
- /admin and /app/[slug]/dashboard load Workspace, WorkspaceBar and Admin. Tenant administration uses /api/[action] for Forma and /api/t/[slug]/[action] elsewhere. Joining and team changes use /api/join/[slug] and /api/team/[slug]. Roles come from permissions.ts and CustomRole. Auth.js checks active identity and sessionVersion.
- tenant.ts binds the restricted role and transaction-local scope. Twenty-two business tables use forced RLS, including Media, ApplicationSetting, AuditLog, catalog and share rows. PlatformEvent, SupportGrant, Tenant and User belong to the control plane. Private image handlers check publication or membership.
- PublicStudio, Studio, Catalog, Settings, Editor and Viewport handle /, /visualizer, /v/[slug] and the two embed routes. proxy.ts restricts frame ancestors. The standalone /panorama viewer is client-side. Existing WebGL projection, shader, polygon and mask code must stay intact. The optional Python service accepts transient analysis requests with manual fallback.
- The shared editor implements draw, corners, perspective, brush, eraser, map import, preview and geometry. The running application has no standalone global library editor, billing gateway, DNS provisioning, email transport or customer job queue. Static images, scripts, integrations, tests and earlier deployment guides were inventoried separately from generated dependencies, caches and local backups.

