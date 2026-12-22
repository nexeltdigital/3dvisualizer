# Delivery status

## Implemented

- [x] Define the surface contract, asset provenance and phase plan.
- [x] Calibrate Siena Loft and visually check a tiled floor, green left wall and marble back wall before expanding the scene catalog.
- [x] Build room and material search, filtering, nine layouts, grout and scale, history, zoom, comparison, favorites, downloads and sharing.
- [x] Seed PostgreSQL with 20 products and 19 scenes. Add role-checked administration, media, taxonomy, CSV import, scene editing and enquiry storage.
- [x] Run local UPerNet segmentation, OpenCV refinement, perspective estimation, brush correction and manual fallback.
- [x] Provide embedding, JavaScript widget, WordPress shortcode and WooCommerce hook.
- [x] Support user-supplied equirectangular panoramas in a separate client-only viewer.
- [x] Write Windows setup, operational notes, test commands and deployment instructions.

- [x] Remaster all 18 additional scenes at 1536 × 1024 and trace floor masks including individual furniture legs and wheels.

## Scope and launch work

- [ ] Replace demonstration scans and 18 floor-only samples with high-resolution supplier assets and independently calibrated wall masks before production sales use.
- [ ] Validate segmentation on representative customer photos, including glass, mirrors and thin foreground objects. No depth-model inference is included.
- [ ] Validate hardware acceleration on target GPUs, touch behavior on real phones, external iframe domains and an actual WordPress / WooCommerce store.
- [ ] Choose a deployment host, provision TLS, backup policies and a shared limiter, and load-test the intended catalog size. The workspace currently runs locally.

See README.md for known limits on material maps, variation, link snapshots and deployment.

## SaaS delivery gates

- [x] Inspect Phase 1 routes, data ownership, renderer and tests. Preserve three reference pixel buffers.
- [x] Migrate existing data into the default workspace without resetting tables.
- [x] Isolate company reads, writes, uploads, links and background cleanup.
- [x] Separate platform and tenant authority. Add invitations, company lifecycle, team grants, support access and audit.
- [x] Verify two independent companies, Phase 1 parity, type checks and production build.
- [ ] Complete stages 2B through 4 in the documented order.
