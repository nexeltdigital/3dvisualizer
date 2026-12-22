# Master administration verification

The acceptance environment used a restored PostgreSQL copy isolated from the local application. Test companies, test receipts and plan revisions remained in that database.

## Results on 18 December 2026

| Check | Result |
| --- | --- |
| TypeScript | tsc --noEmit exited 0 |
| Production compilation | Next.js 16.5.2 webpack build passed, including route generation |
| Browser and API tests | 32 passed across two runs. One new master workflow and 31 regression checks. |
| Unit checks | Five TypeScript tests passed for projection, assets, schema checks and password handling |
| Local AI | Two Python tests passed. The bundled loft image produced floor and back wall polygons, masks and perspective quads. The blank image test exercised vanishing point detection. |
| Rendering | Mean absolute channel difference was zero on 64 × 42 canvas samples for Siena Loft, Library Study and Paris Balcony. This comparison covers those sampled renders. All 18 additional scenes passed the floor and furniture checks. |
| Local migration | A fresh dump preceded the additive migration. After deployment the original Forma account, 19 scenes, 21 surfaces, 20 products and 20 texture references were present. Checksums of the ordered photo and texture paths matched. The 22 tenant policies remained in place. |
| Running application | Signed in on port 3210, opened the platform, selected Forma and opened the permission matrix. Both company admin aliases returned the owner view. The public and legacy URLs rendered the balcony with Verde Alpi. |

**Security checks** included cross-company read and write denials, private file access, same SKU and room ID in separate workspaces, RLS with missing or foreign filters, revoked memberships and sessions, platform role separation, support expiry and blocked support writes. The tests also exercised explicit copy approval, direct feature denial, a platform shutdown overriding customer permission, plan revision isolation, expiry, subscription suspension, duplicate payment references and concurrent product creates. With one slot left only one create succeeded. A zero storage limit rejected upload.

**Coverage limits** include external DNS success, third-party delivery, load testing, a complete end-to-end pass through every form and independent security review. The browser upload test allows manual tracing. The Python tests evaluate the local model separately.



## Before and after

The previous five platform views managed directory entries and support grants. The new panel adds selected customer management with an explicit platform identity, catalog operations, feature policy, commercial control and audit history. The complete customer module matrix is in [CUSTOMER_ADMIN_FEATURE_PARITY.md](CUSTOMER_ADMIN_FEATURE_PARITY.md).

## Modified files

- The global dashboard and customer routes live under app/super-admin. app/api/master handles explicit scoped commands and protected file access. app/embed/visualizer and app/embed/v/[slug] check embedding policy.
- components/Platform.tsx, Insights.tsx, CustomerPicker.tsx and Center.tsx supply navigation, reports, controls and commercial forms. app/workspace.css carries responsive styles.
- Shared changes affect components/Workspace.tsx, WorkspaceForms.tsx, Admin.tsx, Editor.tsx, PublicStudio.tsx, Studio.tsx, Viewport.tsx and Catalog.tsx.
- Server and policy work touches lib/master.ts, offers.ts, controls.ts, policy.ts, transfer.ts, permissions.ts, administration.ts, actions.ts and assets.ts. lib/renderer.ts, shader.ts and store.ts support managed image paths and optional editor maps and scale. The existing projection and unmodified-scene outputs are regression targets.
- prisma/schema.prisma and prisma/migrations/202612180001_master/migration.sql contain the additive migration. tests/workspaces.spec.ts includes the new acceptance test. README.md links the operator and audit documents.

## Reproduce in isolation

Use the [operator guide](SUPER_ADMIN_ARCHITECTURE.md) and [local setup](SAAS_ARCHITECTURE.md). Set DATABASE_URL to a disposable restored database whose name contains verify or test. Set a dedicated AUTH_SECRET, point AUTH_URL and BASE_URL at the verification server, and use the test database's matching seed credentials in the local .env. The tests create accounts, modify feature availability and record test receipts. Never run them against customer data.

```powershell
$env:BASE_URL = 'http://127.0.0.1:3212'
$env:TEST_ADMIN = '1'
$env:TEST_WORKSPACES = '1'
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd start -- -H 127.0.0.1 -p 3212
```

Use another terminal with the same test environment. Run the master test first and the remaining suite second to keep the repeated credential sign-ins within the local login limit.

```powershell
npm.cmd run e2e -- tests/workspaces.spec.ts --grep "master manages"
npm.cmd run e2e -- --grep-invert "master manages"
```

For a hands-on check, create two disposable companies, join through separate browser profiles, publish one product and room in each, then switch companies from the master header. Verify the slug banner, editor changes, role restrictions and published visualizer. Assign a plan with a small limit, save an override and check direct requests. Confirm support is visibly read-only and disappears after expiry. Use a DNS domain you control to verify an actual TXT record.

## Scope and remaining work

- Onboarding uses the company form, one-use invitation and linked setup screens. A fully automated ten-step wizard, outgoing email, password-reset delivery, direct identity profile editing and a support-ticket system remain pending.
- The library provides independent copies of bundled rooms and licensed cross-customer draft transfers. A full versioned global asset authoring system, plan-specific assets, multi-company library distribution, custom panoramas, presets and premium licensing workflows remain pending.
- Existing customer settings, a primary color, logo, default room and product and export watermark are available. Full white-label theming, typography, favicon, localization, arbitrary CTAs, live draft preview, custom host routing, certificate automation and integration key rotation remain pending.
- The commercial model uses INR and manual receipts. Gateway verification, automated collections, taxes on issued invoices, coupons, invoice generation, proration, multi-currency accounting, reminder delivery, API metering and webhooks remain pending. A configured GST percentage is plan metadata. No automated tax or accounting decision is made.
- Reports use actual saved records. Session, product-application, download, QR and conversion telemetry, churn and recurring-revenue accounting, native Excel reports and full historical analytics remain pending. CRM status, agent and notes are available within each selected customer. Global CRM search and notification delivery remain pending.
- Health shows successful application and database reads. Background task retry, infrastructure monitoring, SMTP and payment secret configuration, in-app backup scheduling, full-fidelity customer backup and recovery remain operator work. No automated deletion or web restore is exposed.
- Platform and workspace audit records carry actor, resource detail, timestamp and event identifiers. Some actions include reasons and history. Full correlated request traces, IP capture, complete before/after diffs and tamper-resistant external retention remain pending. UI-only tools have no separate server operation to block. Treat the platform server as a privileged process.
- Global listings currently aggregate workspace records on the server and paginate in the browser. Workspace enquiries and active links display up to 300 rows. Platform audit shows the latest 100 events. Evaluate server-side pagination, load tests and independent security review before production sales.
