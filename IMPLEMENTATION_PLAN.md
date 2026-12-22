# Implementation plan
1. Build the living room, original swatches, projection math and WebGL renderer. Check projected corners, foreground clipping and visual scale in browser before expanding scenes. Add selection, patterns, history, comparison, catalog and export.
2. Migrate and seed PostgreSQL. Add Auth.js roles, validated management APIs, product and room editing, imports and media.
3. Add an independent CPU-capable segmentation service, masks, line estimation and corrective editor. Test model failure and manual path.
4. Expand sample rooms, sharing, enquiries, embeds and responsive UI. Defer true panoramas until core checks pass. Run unit, browser, database and production checks. Record remaining limitations.