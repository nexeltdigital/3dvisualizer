# Geometry contract, version 1

GLB 2.0 uses metres and world Y up. A named mesh with node extras tag, group, area and optional sku identifies an editable primitive. Use a separate node per editable area. Multiple material slots on a Three mesh use a slot suffix when present. Decor occludes hit testing but has no editable tag. Keep identifiers stable across revisions. The authored open-front rooms occupy X -2.9 to 2.9, Z -2.5 to 2.5 and Y 0 to 3. A pose stores eye and target vectors, projection type and zoom. Sample cameras can be outside the open face.

Each generated model is created with node scripts/atelier.mjs. Check glTF units, UVs, material channels, tag names and collision limits after import. Static images and source files do not belong to the GLB contract.

