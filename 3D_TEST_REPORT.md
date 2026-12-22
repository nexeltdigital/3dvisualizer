# 3D verification report

Local Windows production build, 21 December 2026. Next.js 16.5.2 with webpack, Node 22.18.0, PostgreSQL and the existing FastAPI analyzer. Mutating browser tests used the separate verification database on a local server at port 3212. Port 3210 received normal public browser views and interactions, which may increment analytics. No customer catalog fixtures were written to the primary database by this verification.

## Results

- Standalone TypeScript exited 0. Production build completed, including TypeScript and all eight static pages. The final build also passed after the tour and shadow changes.
- All 10 unit tests passed in 4.23 s. Coverage includes UVs and dimensions of three independent GLBs, rejection of truncated buffers, external geometry and out-of-bounds views, removal of untrusted metadata, photo projection, sample assets, validation and password checks.
- 46 distinct Playwright tests passed across runs. The first production batch passed 41 tests in 3.5 minutes. The master customer management case passed separately in 27.7 seconds, isolating login rate limits. Three additional flow cases passed in 14.2 seconds. The final 11-test rerun in 1.5 minutes covered 10 previously passing cases plus the new recording test. The full legacy suite ran before the final tour and shadow patch.
- The two-company test covered access roles, support, database row security, media, links and account status. The dedicated 3D guard test rejected a different tenant's share, a second active share beyond the cap and public model, link and page access after disabling the feature. These are targeted checks. No independent security audit, comprehensive quota matrix or concurrency certification was performed.
- Legacy checks included 18 full-resolution floor and furniture cases, including study and balcony scenes. Three original pixel comparisons showed mean channel error zero. The suite also covered upload, manual correction, panorama, portal logins, an embed boundary and draft management. Two analyzer requests returned HTTP 200.

## Stage evidence

|Stage|Observed result|Scope|
|---|---|---|
|3D-0|3 passed in 56.5 s|2D entry, login, material application, share, export and mobile controls|
|3D-1|1 passed in 1.9 min|Kitchen ready, raycast selected backsplash_main, material, matte finish and zoom changed canvas pixels|
|3D-2|1 passed in 34.6 s|Three rooms, A/B copy, swap, keep, static render, device save, PDF signature, PNG and TXT downloads, selected SKU in JSON, shared restore and revocation|
|3D-3|1 passed in 21.3 s|Brick and checkerboard produced different pixels with no shader errors detected. Lighting selection, 29 m² floor estimate and four captures worked.|
|3D-4|1 passed in 36.2 s and 1 in 11.6 s|After correcting the editor field label and preview navigation, an anonymous write and invalid file failed, a valid model stayed private until publication, a mapped floor became public and the platform editor removed the test room. Policy boundary test passed.|
|3D-5|1 passed in 43.3 s|Island regeneration, walk input, play/pause, showroom navigation and 390 × 844 phone-sized layout|
|3D-6|11 focused checks passed on final build|Includes consent refusal, scoped enquiry plus stored configuration, restored SKU and rotation after reload, 2D fallback without WebGL, browser decoding of a WebM recording and working zoom after recording|

A standalone early recording probe timed out. A later run succeeded. Playback now measures elapsed time from the first animation callback and clamps progress before reading camera keyframes. The final Chrome recording test verified the WebM header, actual decoded dimensions and continued interaction. A separate 12-second tour produced 2,237,465 bytes.

## Browser scope

|Browser|Result|
|---|---|
|Chrome 158 on Windows|Full automated desktop suite and narrow viewport. Hardware WebGL2 in the live performance sample.|
|Edge 159 on Windows|Headless browser loaded the scene on software rendering. Zoom and pausing partway through the tour confirmed movement. Tour performance was poor. See [measurements](3D_PERFORMANCE_REPORT.md).|
|Firefox 162.0.1 on Windows|Headless native Firefox with a clean profile reported the kitchen ready and zoom changed the screenshot.|
|Safari, Android Chrome and iPhone Safari|No physical device or Safari run. Phone viewport and disabled WebGL simulation cover layout and fallback only.|

Dedicated 3D embed origin combinations, every material slot and pattern, all export codecs, touch gestures on hardware, long sessions, simultaneous editors and external hosting remain unverified. No AR or offline render service was tested.

## Reproduction

Follow [setup instructions](3D_IMPLEMENTATION_TASKS.md) with a disposable seeded database. Set DATABASE_URL to that same disposable database for both server and test runner. Use a database name containing verify or test. The fixture needs the existing admin credentials in the local environment file, the Forma catalog, enabled studio, no watermark for recording and a usable local Chrome installation. Run the server on port 3212. Never enable management tests on customer data.

```powershell
$env:BASE_URL="http://127.0.0.1:3212"
$env:TEST_WORKSPACES="1"
$env:TEST_ADMIN="1"
npm run e2e -- tests/workspaces.spec.ts -g "master manages"
npm run e2e -- --grep-invert "master manages"
```

For the final focused suite use `npm run e2e -- tests/atelier-flow.spec.ts tests/atelier.spec.ts tests/continuity.spec.ts`. Reports document observations on one host. Public rollout needs a deployment target, production secrets, rights review, backups, browser and capacity acceptance.


## Cove Kitchen and visualizer navigation update

The subsequent webpack build and standalone TypeScript check passed. All 11 unit tests passed including the new Cove GLB check. A focused Chrome run on the verification workspace passed 11 browser cases in 1.0 minute across atelier.spec.ts, continuity.spec.ts and cove.spec.ts. The four Cove cases also passed against the local Forma site in 22.4 s. The new sample has 21 editable targets including 14 cabinet fronts. The test checked 22 compatible finishes across five collections and 41 products in the full seeded catalogue. It compared exported JSON after whole-set, upper-group and single-door edits, checked undo and selected a group by clicking the canvas. The page switch was exercised both ways at 1440 and 390 CSS pixels. Narrow viewport tests are simulated. The independent panorama route and normal room upload still work outside the two-mode switch. Switching pages starts a new view, so save work before leaving.
## Live 3D comparison

The 21 December production build passed the Next.js TypeScript step and webpack build. A focused suite on the isolated verification database passed 18 cases in 1.4 minutes. It covered the existing studio, CRM, links, mobile fallback, 2D continuity, four-look manager, doors and new live comparisons. The two non-mutating comparison cases ran twice on the local Forma site and all four passed in 36.9 seconds. These were desktop Chrome runs including a simulated 390 × 844 viewport.

The live tests sample pixels on the two door groups, move the divider, check zoom, edit either side, swap, copy and keep each result. A saved project and a separately opened revocable share restored the split at 52 percent. The PNG test decoded the exported image and checked the two material colors. One development run had an unexpected left-side color. This did not recur in the production runs above. No specific cause was confirmed.

To repeat, include tests/live-compare.spec.ts in the focused suite. The share test requires the isolated workspace configuration. The comparison uses a common camera and lighting for both material schemes. Keeping a side leaves the live comparison. Save before keeping to retain an editable pair.