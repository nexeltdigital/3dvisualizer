# Forma SaaS architecture

This document records the Stage 2A baseline. See [the master panel guide](SUPER_ADMIN_ARCHITECTURE.md) for the subsequent migration and commercial controls.

Stage 2A keeps one App Router server, PostgreSQL database, Prisma client, renderer and optional FastAPI process. The control plane manages identities and company records. Each workspace operation runs in a transaction bound to one resolved tenant. Company data never enters a module-level cache. Existing public links resolve to the default workspace. New company URLs use /v/[slug] and /app/[slug]/dashboard. The separate /super-admin area checks platform privileges independently of company membership.

The database serves as the storage boundary for uploaded assets. Public room illustrations and swatches supplied with the application are shared static demonstration assets. A customer photo submitted to analysis is transient until explicitly shared. The original projection, renderer, shader and public interactions are regression targets.

The staged commercial release requires the gates in PHASE_2_IMPLEMENTATION_PLAN.md. This foundation should not be advertised as a finished subscription service.

## Local development

Use Node 22, npm, PostgreSQL 17, and Chrome for the supplied Playwright tests. In PowerShell start in the project root. On a fresh Windows installation the existing helper starts a private PostgreSQL cluster and provisions a random .env. With an established external database, use your own environment configuration and skip the helper.

```powershell
npm.cmd ci
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local.ps1
npm.cmd run db:generate
npx.cmd prisma migrate deploy
npm.cmd run seed
npm.cmd run dev -- -H 127.0.0.1 -p 3210
```

Run the migrations using a database owner able to create or join the restricted forma_workspace role. Stop an older server before replacing its schema. If you use a hosted database, first confirm that the provider supports these operations. Bootstrap only in a trusted environment. On an upgrade, the existing seeded admin email and password must match the stored identity. A password reset is never implicit. The seed only creates a platform administrator if none exists. The original admin can access both the default workspace and platform after bootstrap. Later role changes are explicit.

| Environment variable | Use |
| --- | --- |
| DATABASE_URL | PostgreSQL connection string |
| AUTH_SECRET | Independent random secret shared by replicas |
| AUTH_URL | Canonical external URL behind the trusted proxy |
| ADMIN_EMAIL and ADMIN_PASSWORD | First seed and opt-in admin test credentials. Use at least 14 characters for the password |
| AI_URL | Optional private FastAPI origin for the existing analysis service |
| TRUST_PROXY | Set to 1 only if the edge overwrites the client IP header |
| BASE_URL | Browser-test server address |
| TEST_ADMIN and TEST_WORKSPACES | Opt-in test flags for an isolated database |

## Operator walkthrough

1. Open /super-admin, sign in, and create a company with a unique slug and owner email. Copy its invitation into a private channel you control. The token is shown once and lasts 48 hours.
2. Open that URL in a separate browser profile. New owners set their own password. Existing identities sign in before joining. New companies begin with an empty catalog. Reissuing an invitation invalidates the previous one for the same workspace and email.
3. Use /app/SLUG/dashboard for products, room surfaces, uploaded media, workspace settings and the Team menu. Publish a product and a room to make them available at /v/SLUG. Authorized members can download catalog metadata as JSON. The default workspace retains /admin, /visualizer, /embed/visualizer and /panorama.
4. Use the platform Companies table to edit profile details, review usage, suspend, reactivate or archive a company. Suspension blocks new public and staff requests for the company and ends its support grants. Reactivation restores access to the saved catalog. Archived deletion dates schedule a manual review. There is no destructive purge. Support staff enter a reason of 10 to 300 characters for a 15-minute read-only session and use End session when done.
5. Assign platform roles only to an existing, independently verified account. Support can start read-only sessions. Finance can see the company directory and billing profile information. Platform role changes invalidate old sessions. Workspace access is managed separately.

## Verification on an isolated database

Create a disposable PostgreSQL database with a name containing verify or test and an independent Auth.js secret. Use a separate server on port 3212 pointing to that database. Ensure the .env admin credentials match the test database. Avoid running these admin checks against customer data. The workspace suite creates two companies and new users. Destroy only the disposable test database after review.

```powershell
$env:DATABASE_URL = 'postgresql://USER:PASSWORD@127.0.0.1:5432/forma_verify'
$env:AUTH_SECRET = node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
$env:AUTH_URL = 'http://127.0.0.1:3212'
npm.cmd run db:generate
npx.cmd prisma migrate deploy
npm.cmd run seed
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd start -- -H 127.0.0.1 -p 3212
```

In a second terminal set the same test DATABASE_URL, then run the following commands.

```powershell
$env:BASE_URL = 'http://127.0.0.1:3212'
$env:TEST_ADMIN = '1'
$env:TEST_WORKSPACES = '1'
npm.cmd run e2e
```

## Release procedure

Back up the database with pg_dump in custom format and store the archive encrypted outside the application. Restore to an isolated database with pg_restore --exit-on-error, migrate the copy and compare record counts, photo paths and SKU-linked texture references. Retain the pre-upgrade application artifact and role definitions. Exercise representative accounts before switching traffic.

For a controlled deployment, drain old processes, run npm ci, generate the Prisma client, apply prisma migrate deploy with a migration credential, bootstrap the administrator once, build with npm run build and start the Node service with npm start. Replace the seed credentials in the runtime with a secret-managed database connection and Auth.js secret. Keep AI_URL on a private network. Terminate HTTPS and validate the Host header at the edge. Forward the correct protocol, overwrite forwarding headers, limit body sizes and rate-limit sensitive endpoints across replicas. Never serve .local, .env, build caches or database files. Disable shared proxy caching for sessions, private images, management pages and their APIs.

Use separate migration and runtime credentials. The runtime role needs usage on public, membership in forma_workspace with SET ROLE permission, read/write on the control tables User, Tenant, PlatformEvent and SupportGrant, and no database ownership, superuser or BYPASSRLS privilege. Use an isolated database and dedicated application roles. Do not grant direct table access to company users. Scheduled share expiry runs hourly in the server, or via node --env-file=.env scripts/purge.mjs with tsx installed. For rollback, stop writes and restore the verified pre-upgrade backup to a new database with the matching previous application. Reconcile writes made after the snapshot before cutover.

Production gates still include external identity and email delivery policy, deployment-specific access controls, monitoring, load tests, retention approval and the remaining subscription features.

## Operational checks

- After upgrading, sign in again. Existing sessions without a session version are no longer accepted. Rotate the bootstrap password from the workspace password control, update protected test credentials if applicable and remove seed credentials from the production server.
- A new company has its own URL and empty catalog. Send the one-use invitation through an approved private channel. Automatic email delivery is pending. Verify the company name, published catalog and private-media permissions in separate browser profiles.
- If an invitation expires or is disclosed, reissue it for the same company and address. For an existing account, sign in with the matching address before accepting. For a departed member, disable the membership. Check the audit log after changing grants.
- During an incident, suspend the company, preserve the audit records and review any active links. Previously downloaded files cannot be recalled. Restoring company access is separate from any future payment decision.
- Use a trusted TLS proxy and set AUTH_URL to the external origin. Leave TRUST_PROXY unset unless the edge overwrites X-Real-IP. Local throttling shares a single bucket per action when the proxy is untrusted. Enforce a distributed limit before scaling across replicas.

The optional AI process is configured separately in [README.md](README.md). The interactive editor supports manual drawing when analysis is unavailable. A passing photo workflow alone does not measure the model's accuracy.

## Stage 2A verification record

Windows local run on 17 December 2026 with PostgreSQL 17 and a production Next.js build.

| Check | Observed result |
| --- | --- |
| TypeScript and production build | Both passed |
| Local database upgrade | Applied 202612170001_workspace to the restored copy and then to the local database. The local database has one workspace, forma, with 22 tenant policy definitions. Counts before and after were 19 rooms, 21 surfaces, 20 products, 20 texture records and one user. The ordered room image paths and product texture paths had matching checksums. |
| Unit tests | 5 passed, covering projection, degenerate planes, assets, data validation and password hashing |
| Playwright | 31 passed in 4.2 minutes on the isolated verification server |
| Renderer | Siena Loft, Library Study and Paris Balcony produced zero mean channel difference on the 64 × 42 reference samples. The test does not compare every full-size pixel. |
| Catalog | All 18 additional scenes rendered with floor and foreground checks. Comparison, nine layouts, HD export, sharing, mobile controls and manual correction passed. |
| Workspace boundaries | Two companies used the same SKU and room ID. Cross-company reads, mutations, private media, analytics, exports and share resolution were blocked. RLS was exercised without an explicit tenant filter and with a foreign tenant ID. |
| Privileges | Company Admin platform denial, custom grants, disabled membership, support limits, finance restrictions, password and role session revocation, invitation replay prevention, suspension, archival and recovery passed. |

The test database retains its own fixtures. The Stage 2B quota, entitlement and expiry checks, Stage 2C global library copy checks and Stage 2E payment verification checks remain pending. No payment gateway or outgoing email is required to run this release.
