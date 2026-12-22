# Execution order and gates

0. Inventory application, public reference observations, existing tests, database and asset rights. Preserve a source snapshot. Run photo and login baseline before shared edits.
1. Author the kitchen from metric primitives. Export named GLB surfaces. Load dynamically in the tenant page. Verify perspective, orbit, selection, mapping and material changes with Chrome.
2. Add rooms and looks, saved configuration, consented enquiries, static capture and export. Verify comparisons and link restoration.
3. Extend physical patterns, lighting, selection groups, estimates and furniture. Check numeric and pixel results.
4. Wire publishing, limits, scoped admin and audited platform control. Exercise isolation, unauthorized actions and downgrade paths.
5. Gate advanced tours, parametric assets, showrooms and device-specific features behind real capability checks. Defer unverified AR and optional rendering workers.
6. Measure actual rendering, baseline regression, type check, production build and browser matrix. Do not certify untested targets.

Each milestone must record evidence and gaps. An unverified capability remains open. Production rollout requires a supplied target and acceptance of unresolved limitations.



## Stage ledger

All stages use the existing workspace database and permissions. No table, role, migration, paid SDK or secret was added. The settings below are scoped to a tenant. Stages describe delivery milestones. Open work remains before the complete commercial brief can be accepted.

|Stage|Delivered and files|Data and assets|How to verify and outstanding work|
|---|---|---|---|
|3D-0|[Architecture audit](3D_STUDIO_ARCHITECTURE.md), [reference matrix](3D_REFERENCE_FEATURE_MATRIX.md), [asset provenance](3D_ASSET_PIPELINE.md), pre-change source snapshot|Read-only audit and existing photo fixtures|Run tests/legacy.spec.ts. Reference behaviors marked unverified need a separate observed walkthrough.|
|3D-1|scripts/atelier.mjs, lib/atelier/{engine,model}.ts, components/atelier/{Entry,Atelier}.tsx and studio.css, app/v/[slug]/3d and model route|assets/atelier/kitchen.glb plus published products|Select a door, backsplash, counter, floor or wall, change a compatible material and orbit. Three.js physical materials, approximate contact shadows and bump. More calibrated maps and authored rooms are needed.|
|3D-2|Projects.tsx, projects.ts, exports.ts, app/api/atelier/[slug], embed route, components/Studio.tsx and proxy.ts|Living and bedroom GLBs, 3d:share records, Enquiry and 3d:lead metadata, device storage|Copy A into B, edit and swap, save and restore, test static output, export, revoke a link. Account sync, persistent revocation management and email delivery remain open.|
|3D-3|tile.ts, estimate.ts, engine.ts, Atelier.tsx and Projects.tsx|Project look, pose, lighting and selection data|Try a pattern, lighting, up to four looks and an estimate. Live A/B uses the same camera for both sides. The separate manager shows up to four snapshots. Layouts and rules are simulations. There is no full cut optimization or guaranteed pricing.|
|3D-4|Management.tsx, Editor3.tsx, lib/atelier/{scenes,manage,validate}.ts, app/app/[slug]/3d-scenes, app/super-admin/3d-scenes, components/Admin.tsx and Platform.tsx, lib/offers.ts, model and manage APIs|3d:library, 3d:model, 3d:version, 3d:events and existing audit log|Use the [admin checks](3D_ADMIN_FEATURE_MATRIX.md) and [entitlements](3D_SUBSCRIPTION_FEATURE_MATRIX.md). The library and editor are tenant-specific. Advanced global distribution and metering are pending.|
|3D-5|island.ts, Tour.tsx and app/v/[slug]/showroom|3d:videos monthly counters, island dimensions in look data|Resize the kitchen island, move the living-room table, walk and play a tour. Walk bounds are approximate. No room CAD, generalized cabinet builder, MP4, AR or render farm.|
|3D-6|next.config.ts, tests/atelier.test.ts, atelier.spec.ts, atelier-flow.spec.ts, continuity.spec.ts, README and 3D reports|No new schema. Run mutating tests on a disposable database.|See [results](3D_TEST_REPORT.md) and [timings](3D_PERFORMANCE_REPORT.md). Physical mobile, Safari, load testing and external deployment remain open.|

## Running locally

For a fresh installation follow README and SAAS_ARCHITECTURE for PostgreSQL, migrations, grants and the seed. On an existing installation keep its current data. Configure DATABASE_URL, AUTH_SECRET, ADMIN_EMAIL and ADMIN_PASSWORD using the existing setup. AI_URL connects the independent photo analyzer. The geometry renderer has no AI dependency. Never ship the local environment file or database with source.

```powershell
npm ci
npm run db:generate
npm run typecheck
npm test
npm run build
npm run start -- -p 3210 -H 127.0.0.1
```

Open [the kitchen](http://127.0.0.1:3210/v/forma/3d/kitchen) with a WebGL2 browser. Try living and bedroom in the room picker. The 2D path remains /visualizer. The original assets ship with source. Only rerun `node scripts/atelier.mjs` when intentionally regenerating them. See [scene contract](3D_SCENE_SCHEMA.md), [materials](3D_MATERIAL_SCHEMA.md) and [Blender handoff](BLENDER_EXPORT_GUIDE.md).

Deploy the Node runtime with PostgreSQL access, required model files and the existing public catalog. Check model responses and customer origins on the actual deployment host. Configure HTTPS and backups including settings before enabling shared links. To suspend access disable studio3d on the relevant plan or company. To roll back code preserve settings, uploaded models and history with the database backup.