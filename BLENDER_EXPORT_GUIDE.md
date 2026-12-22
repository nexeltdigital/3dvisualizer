# Blender authoring handoff

The shipped reference models are generated with Node and Three.js. Blender is optional and was unavailable on the development machine. Keep source .blend files outside public storage. Work on a copy.

1. Model in metric units at scale 1. Place the center of the finished floor at the origin. Z is up in Blender. Frame the entry from negative Y. Keep walls open on the viewing side. Check a one-metre cube after import.
2. Separate each editable face or component. Use unique ASCII identifiers such as floor_main, base_door_1, backsplash_main. Assign custom object properties tag, group, area (numeric square metres) and optional sku. Use product application spelling including Cabinet, Wardrobe, Kitchen Backsplash, Countertop, Floor or Wall. Leave decor untagged.
3. Apply rotation and scale before unwrapping. Check face orientation and non-manifold geometry. Recalculate normals outside, preserve bevels and unwrap a 1 m square to one UV unit. Keep grain direction consistent across matching doors. Do not bake diffuse color into interchangeable surfaces. For static decor use non-overlapping UV2 and bake occlusion only if the delivery profile supports maps.
4. Keep the delivery copy free of external dependencies, scripts, cameras and tracking data. Trim invisible faces, instance repeated decorations, triangulate for predictable slots and verify the bounding box. Export glTF binary with Y up, UVs, normals and custom properties. The optional local helper validates basic authoring constraints. Only run on trusted local authoring files.
5. Review geometry and UVs using a measured checkerboard. Compare real dimensions and part identifiers to the manifest. Save a thumbnail from the studio camera. Keep a new revision for any renamed parts. Optional Blender stills require matching camera, materials and color settings. Do not present a generic still as a customized image.

Example in a trusted Blender install

```
blender --background kitchen.blend --python scripts/export_scene.py -- kitchen.glb
```

