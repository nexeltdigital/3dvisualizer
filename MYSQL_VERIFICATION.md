# Local MySQL verification

Checked on 23 December 2026 with MySQL Community Server 9.1.0, Prisma 6.19.3 and Node.js 22.18.0 on Windows. This run covers the local installation. No hosted database was accessed.

## Data and restart

The application uses the local MySQL database `forma_studio` on loopback port 33319. The runtime account has data access only. The previous PostgreSQL instance is stopped. Its database directory, a PostgreSQL archive and the previous connection configuration remain private under `.local`. Keep this directory out of version control and deployment packages.

After restarting this PC, run the following commands from the project folder to start the existing database and built site.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local.ps1
npm.cmd start -- -H 127.0.0.1 -p 3210
```

Use the [AI service instructions](README.md#ai-service) for photo analysis. Use the [setup instructions](README.md#windows-setup) for a fresh installation.

## Verification record

The production build, TypeScript check and all 11 unit tests passed. The broad Playwright run passed 53 tests. After the storage accounting fix, a focused run passed five tests on the rebuilt app, including the remaining master control test and four repeat checks. Together these runs cover 54 distinct Playwright tests.

| Check | Result |
| --- | --- |
| Schema | A clean MySQL deployment created 27 application tables and 43 foreign keys. Prisma reported no schema drift. |
| Transfer | Compared all 270 records across the 27 application tables before switching. The comparison included nested JSON values, timestamps and credentials without printing record contents. |
| Catalog | All 41 published products and 19 rooms loaded. All six existing shared designs opened. |
| Accounts | Existing credentials authenticated and opened the user, company and platform dashboards. |
| Tenant boundaries | Cross-company queries and writes, support sessions, membership changes and media access were exercised against a separate test database. |
| Visualizers | Desktop and mobile 3D comparison, door selection, model uploads, 2D room masks, export, sharing and AI photo analysis passed. All three baseline floor images had zero mean channel error. |

## Operational limits

MySQL workspace isolation depends on server-side scoping and compound foreign keys. Review raw SQL, global access and nested reads separately. Keep migration credentials separate from the running app. The baseline creates an empty schema. It does not transfer records between database engines.

Run write tests only on a separate server and disposable database as described in [the verification guide](SAAS_ARCHITECTURE.md#verification-on-an-isolated-database). This check did not exercise a hosted deployment, production load or a backup restore.
