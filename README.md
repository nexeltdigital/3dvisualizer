# Forma Room Studio

## Interactive 3D studio

After the normal setup, open `/v/forma/3d` for Cove Kitchen, `/v/forma/3d/kitchen` for Linea Kitchen, `/v/forma/showroom`, `/app/forma/3d-scenes` or `/super-admin/3d-scenes?company=forma`. Replace forma with the company slug. The four GLBs under assets/atelier are required on the Node server. No extra 3D secret or database migration is needed on an existing workspace installation.

The highlighted toolbar button switches between the 2D and 3D pages in the same workspace. Save an edited design before switching. On narrow screens the label is abbreviated. Photo upload stays in the regular 2D tools. The panorama route remains available independently.

Use **Compare** for a live split. Your current room starts on both sides with Look B selected for editing. Choose finishes in the catalogue, change sides with Look A and Look B, and drag the divider. Left and right arrow keys move the focused divider. Enter or a double-click centers it. Copy A to B, swap designs or keep one to return to the room. Closing Compare keeps the editing side. Lighting and camera movements are shared. Save or share before keeping a side to preserve the split. PNG, JPEG and WebP include the divider. For two to four named previews use **Rooms → Manage saved looks**.

The default Forma library opens Cove Kitchen. Existing saved library defaults take priority. Choose **All doors** for the whole set, a named group to apply a single finish to that run or **Single door** to edit a single panel. Use **Compatible** to filter the catalogue for the current selection and **Full catalogue** to browse all published materials. Clicking an incompatible product in the full list targets the first suitable surface in the room.

For an existing seeded Forma installation, run `npx tsx scripts/install-cove.ts` once to add the 21 sample finishes. This leaves existing SKUs and published scene edits intact. The bundled sample assets are ready for use. Recreate them with `node scripts/atelier.mjs cove` and `node scripts/decors.mjs` only when regenerating assets.

See the [implementation and setup](3D_IMPLEMENTATION_TASKS.md), [admin guide](3D_ADMIN_FEATURE_MATRIX.md), [subscription controls](3D_SUBSCRIPTION_FEATURE_MATRIX.md), [test evidence](3D_TEST_REPORT.md) and [performance measurements](3D_PERFORMANCE_REPORT.md).

The [Master panel guide](SUPER_ADMIN_ARCHITECTURE.md) covers platform roles, plans, customer management and deployment. See the [acceptance report](SUPER_ADMIN_TEST_REPORT.md) and [feature comparison](CUSTOMER_ADMIN_FEATURE_PARITY.md) for current scope. Earlier Stage 2A documents describe the previous release.

The [Stage 2A operator guide](SAAS_ARCHITECTURE.md) covers the workspace migration, grant setup, local testing, production deployment and rollback. The [security notes](MULTI_TENANCY_SECURITY.md) describe access boundaries. See [delivery gates](PHASE_2_IMPLEMENTATION_PLAN.md) for commercial features that remain pending.

Forma is a self-hosted surface visualizer. Next.js serves the room editor, embed and staff dashboard. Three.js renders the materials in the browser. MySQL stores the catalog and shared designs. A separate CPU-capable FastAPI service analyzes uploaded photos. There is no paid API requirement.

## Sign-in pages and dashboards

| Audience | Login | Signed-in view |
| --- | --- | --- |
| User | `/login` | `/user/forma` or `/user/<slug>` for a specific public gallery |
| Company Admin | `/company/login` | `/app/<slug>/dashboard` or `/admin` for the default workspace |
| Super Admin | `/super-admin/login` | `/super-admin` |

The three designs use the existing account session. Signing in on a different page does not change permissions. Company login lists active memberships with view permission and opens a single match directly. The gallery uses the same published catalog as the guest visualizer. Favorites are shared with the visualizer in the current browser profile for that company and are visible to other people using that browser profile. The visualizer remains accessible without an account at `/visualizer` or `/v/<slug>`.

## Hostinger deployment

Import `nexeltdigital/3dvisualizer` as a [Node.js web app](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/). Choose the Next.js preset, branch `main`, repository root, npm and Node.js 22.18+ on the 22.x line. Use the default Next.js output and enable Auto-deployment. Install build dependencies, including Prisma and TypeScript.

1. Set `AUTH_URL` to the public HTTPS origin and `AUTH_SECRET` to a new random server-side secret. Set `AUTH_TRUST_HOST=true` only behind the trusted Hostinger proxy.
2. Attach a dedicated [Hostinger MySQL database](https://www.hostinger.com/support/connecting-a-hostinger-mysql-database-to-a-node-js-application/) and check the injected `DATABASE_URL`. For manual setup, use the format in .env.example and URL-encode the credentials. Never upload the local .env or .local folder.
3. For a **new empty database** set `ADMIN_EMAIL` and a strong, unique `ADMIN_PASSWORD` of at least 14 characters. If the build environment has database access, use `npm run build:setup` once. This builds the site, applies Prisma migrations and seeds the default workspace. If only the runtime can reach MySQL, run `npm run db:generate`, `npm run db:deploy` and `npm run seed` once from a trusted environment with database access. Skip bootstrap for an existing populated installation.
4. Use `npm run build` for subsequent deployments. It regenerates the native Prisma client and builds Next.js without modifying database records. Remove the bootstrap credentials after setup. For future schema changes, back up the database and run `npm run db:deploy` with a migration account before deploying dependent code.
5. Verify `/visualizer`, `/v/forma/3d` and the three login pages. To enable automatic photo analysis, deploy the Python worker separately and set `AI_URL` to its server-accessible origin. Manual surface editing remains available without the worker.

GitHub deploys source and bundled samples. Local users, saved designs and uploads stay in the local database unless separately migrated.

## Windows setup

Use 64-bit Node.js 22.18 or newer in the 22.x line, Python 3.12, MySQL 8+ (or MariaDB 10.6+), and a browser with WebGL 2. Chrome is required for the supplied browser tests. Keep the workspace and build cache on a disk with several GB free. Use PowerShell in the project root. The following uses npm.cmd so the PowerShell npm shim is unnecessary.

### First run

Create an empty MySQL database with utf8mb4 and a dedicated account. Copy .env.example to .env and set DATABASE_URL, AUTH_SECRET, ADMIN_EMAIL and ADMIN_PASSWORD. Set AUTH_URL to the actual site origin or omit it for local development. Choose a random admin password of at least 14 characters and a separate random session secret. Stop Next before regenerating Prisma Client on Windows.

The MySQL baseline creates tables in an empty database. It does not copy PostgreSQL records. Keep the original database and backup intact during a conversion. Verify the imported data, including users, tenant memberships, files and share links, before switching connections. PostgreSQL migration history is preserved under prisma/postgresql-archive. Never reset an existing database to resolve migration history differences.

```powershell
npm.cmd ci
npm.cmd run db:generate
npx.cmd prisma migrate deploy
npm.cmd run seed
npm.cmd run dev -- -H 127.0.0.1 -p 3210
```

For an existing project-local instance under .local/mysql, run `powershell.exe -NoProfile -File .\scripts\local.ps1` after reboot before starting Next.js. The helper uses .local/mysql-home.txt or MYSQL_HOME and listens on loopback port 33319. Skip it when using an external MySQL server.

- [Studio](http://127.0.0.1:3210/visualizer) opens Siena Loft. Choose a wall or floor, then a material. The layer menu toggles markers and opens the surface editor. Drag to pan a cropped or magnified image.
- [Dashboard](http://127.0.0.1:3210/admin) accepts the seeded ADMIN_EMAIL and ADMIN_PASSWORD. The local values are in .env. No default password is included in source. Auth.js uses a signed session. Passwords are salted and hashed with scrypt.
- [Panorama](http://127.0.0.1:3210/panorama) accepts a user-supplied, level, full-sphere 2:1 equirectangular photograph. Draw masks in the unwrapped image, enter the camera-to-plane distance and wall heading, and assign materials. The panorama stays in this tab. An ordinary landscape picture cannot supply the missing viewpoints.
- Without DATABASE_URL, the bundled sample room editor can run in preview mode. Database-backed administration, uploads, enquiries and sharing require a configured database and auth secret.

### AI service

Use a second PowerShell window in the same folder. Python reads service variables from its process environment. No model is bundled in the distributable source. Read the model notes below before downloading weights.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r ai/requirements.txt
.\.venv\Scripts\python.exe ai/download.py
.\.venv\Scripts\python.exe -m uvicorn ai.main:app --host 127.0.0.1 --port 8061
```

Keep port 8061 private. The Next server validates and normalizes JPG, PNG and WebP with Sharp, then sends only the image to the internal service. The app shows upload progress and opens the correction editor for all results. If the service is unavailable, the same editor starts with an empty surface. Click successive boundary points, set perspective corners in clockwise order starting at the top left, enter real dimensions, and erase occlusions. Draw starts a replacement polygon. Undo restores the previous outline. Import masks as white visible areas on black. The base light setting controls how much of the photo brightness is retained. For a ceiling, set the far corners toward the horizon.

The default is the [MIT-licensed UPerNet ConvNeXt-Tiny ONNX export](https://huggingface.co/JElvis/upernet-convnext-tiny-ade-onnx) of [OpenMMLab's model](https://huggingface.co/openmmlab/upernet-convnext-tiny). The installer fetches about 238 MB into .local, pins the revision and verifies SHA-256. Keep the model license with any redistribution. Only setup needs access to Hugging Face. Runtime inference works offline.

Inference uses ADE20K classes, OpenCV GrabCut refinement, connected components and line intersections. Class masks preserve excluded objects. Monocular scale is approximate. A wall label can combine multiple planes. Split these by drawing or erasing and adding another surface. Reflective floors and narrow chair legs often need touch-up. There is no metric depth reconstruction or SAM 2 checkpoint. Without a reliable vanishing point the service lowers confidence and estimates perspective from the visible bounds.

### Environment

| Name | Use |
| --- | --- |
| DATABASE_URL | Server-only Prisma MySQL connection string |
| AUTH_SECRET | Auth.js session secret, at least 32 random bytes |
| AUTH_URL | Public canonical URL behind a reverse proxy |
| ADMIN_EMAIL, ADMIN_PASSWORD | Seed inputs. Remove from the deployed runtime after provisioning and keep in a password manager |
| AI_URL | Internal analysis service origin, default http://127.0.0.1:8061 |
| TRUST_PROXY | Set to 1 only when a trusted proxy overwrites X-Real-IP and blocks direct access. Otherwise local limits share a bucket |
| SEGMENTER | Path to a trusted ONNX file with a 512 × 512 RGB ImageNet-normalized input and NCHW ADE20K logits |
| AI_THREADS | ONNX CPU thread count, default 3 |
| CUDA | Set to 1 after replacing onnxruntime with onnxruntime-gpu and installing compatible CUDA libraries. CPU remains a fallback |

## Operating the studio

Use Compare for the draggable original/result split. Side by side freezes a design on the left. Apply another product to the live view on the right. Download provides PNG, JPEG, or a materials JSON file. Full HD fits the whole photo within 1920 × 1080 on white. Original dimensions refer to the normalized source, up to 4096 on the long edge for uploads. The export excludes the toolbar and markers. Favorites persist in browser storage.

The catalog contains fictional demonstration products. Customers can submit an enquiry from product details. No email or external message is sent automatically. Share stores a snapshot and returns a random bearer link. The server must be reachable from the recipient's device. Loopback links work only on this PC. A shared design references live product SKUs, so unpublishing a product can change an old design.

### Catalog and permissions

The default workspace lives at /admin. Platform administration lives at /super-admin. Use Team to invite staff and configure workspace permissions. A platform role alone grants no permanent membership in a company. Use the separate support flow for audited, read-only access.

- Upload images in Media library. Copy the generated paths or use the product form to upload texture files. The current shader alternates the first two images and varies orientation and brightness. Normal and roughness paths are catalog metadata.
- Use public/products.csv as the import template. The header is required. Join multiple applications and texture paths with a vertical bar. Width, height and thickness are in millimetres. Rows upsert by SKU in a transaction, up to 500 per import. Use published=false to stage drafts.
- Add a scene from Room scenes. Check the AI masks or draw new ones, set dimensions, angle, optional shadow map and vanishing point, preview, then publish. Admin scene photographs are persistent catalog content.
- Source images and generation prompts are in [ASSETS.md](ASSETS.md). All 19 scenes are 1536 × 1024. Siena Loft has three editable planes. The other 18 have individually traced floor masks. Run `npm run seed` to upgrade the original stock rooms in an existing database. This preserves custom photos, thumbnails, edited geometry and previously shared scene snapshots. For selling real products, replace demo assets with measured manufacturer scans and authorized high-resolution room photos.

## Embedding

In Settings add the exact parent HTTPS origin without path or trailing slash. Local development also accepts http://localhost with an optional port. Frame restrictions apply to /embed/visualizer. Other editor pages restrict framing to the same origin.

```html
<iframe title="Room studio" allowfullscreen width="100%" height="800"
  src="https://studio.example.com/embed/visualizer?room=living-room&product=FM-1001"></iframe>
```

The script creates its own iframe. Paste the following into an HTML block or an Elementor HTML widget.

```html
<script src="https://studio.example.com/widget.js" data-room="living-room" data-product="FM-1003"></script>
```

Direct links also support /visualizer?product=FM-1003 or /visualizer?room=living-room. A parent can send a compatible SKU with the following code. Validate both source and origin on replies.

```js
const target = 'https://studio.example.com'
const frame = document.querySelector('iframe')
frame.contentWindow.postMessage({type:'forma:product', sku:'FM-1004'}, target)
window.addEventListener('message', event => {
  if (event.origin !== target || event.source !== frame.contentWindow) return
  if (event.data?.type === 'forma:selection') console.log(event.data.sku)
})
```

For WordPress, copy integrations/forma.php into wp-content/plugins/forma/forma.php. Define FORMA_STUDIO_URL in wp-config.php with the HTTPS deployment origin and activate Forma Room Studio. Insert [forma_room product="FM-1001" room="living-room"]. WooCommerce single product pages use the product SKU when present. Match supplier SKUs to the catalog before enabling this integration.

## Tests and deployment

```powershell
npm.cmd test
npm.cmd run typecheck
.\.venv\Scripts\python.exe -m unittest ai.test_detection
npm.cmd run build
npm.cmd run start -- -H 127.0.0.1 -p 3210
```

Run browser checks against a running instance in a separate terminal. Use a disposable seeded database. The tests create expiring links. The opt-in admin check creates and removes private drafts.

```powershell
$env:BASE_URL='http://127.0.0.1:3210'
$env:TEST_ADMIN='1'
npm.cmd run e2e
```

Deploy as a long-running Node server with a separate private FastAPI worker and persistent MySQL. On the target OS run npm ci, generate Prisma Client, deploy the checked-in migrations, provision the initial administrator, run the build, then start the app. Use a dedicated low-privilege database role for normal runtime. Deploy the Python service with pinned, verified model weights. No static export is supported. Put TLS and request limits in front of Next. Forward the correct host and protocol, reject unknown host headers and strip untrusted forwarding headers. Configure a request timeout longer than the analysis timeout of 90 seconds.

Admin settings control branding, upload size from 1 to 24 MB and share lifetime from 1 to 365 days. Uploaded customer photos are processed transiently until sharing. Share data and masks are stored in MySQL, accessible to the bearer and authorized admins. Expiry is checked at read time. Node removes expired rows on startup and hourly for each workspace. In ephemeral deployments schedule `node --env-file=.env scripts/purge.mjs` hourly with database credentials supplied securely. Define backup retention separately. Never expose .env, .local or the source tree as a static web root.

Before public launch, use an origin and host allowlist, encrypted storage and backups, an external rate limiter for multiple replicas, and an administrator access policy. The built-in limiter is process-local. Run performance, accessibility and device checks on your hardware. The server currently delivers published catalog metadata together and progressively loads texture images. For very large inventories, paginate the database response and move media to durable object storage. The WordPress integration, external HTTPS deployment and GPU provider require target-environment verification.
