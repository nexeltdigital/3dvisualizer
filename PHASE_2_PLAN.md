# Phase 2 implementation plan

## Audit

Next.js App Router uses Auth.js credentials, Prisma and PostgreSQL. The public editor uses Zustand, Three.js, normalized homographies, a photo plus transparent WebGL canvas and an export compositor. The CPU analysis service remains independent. Public pages already read the database. The current admin loads every record and edits the live room in place. Taxonomies are partial. Media stores a WebP blob without an original or usage data. The current editor handles basic polygon and mask edits. Tests already cover 19 rooms, nine patterns, comparison, export, sharing, filters, AI fallback and panoramas.

## Sequence

1. Capture browser and unit baseline before implementation. Back up local data. Apply an additive migration and retain Phase 1 IDs, relationships, media URLs, room geometry and product SKUs. Extend session checks and roles.
2. Provide a responsive admin workspace with database metrics, paginated product and room lists, taxonomy tools, bulk operations and protected staff controls.
3. Store snapshots separately from live scenes. Build a dedicated surface workspace with normalized geometry, mask editing, independent projective references and the existing engine for preview. Preserve the customer upload flow.
4. Use shared surface defaults and compatibility rules in preview and customer flows. Extend compositing only for explicitly configured occlusion and lighting. Preserve legacy output.
5. Add asset management, original retention, deduplication, bounded CSV and ZIP imports and usage protection.
6. Check migration, role enforcement, editing, publishing, real-file imports, customer rendering, TypeScript and production build. Document deployment, limitations and tests.
