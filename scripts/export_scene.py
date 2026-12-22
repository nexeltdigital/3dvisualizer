"""Local authoring helper for trusted Blender scenes only."""
import bpy
import sys
from pathlib import Path

dest = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
if dest.suffix.lower() != ".glb":
    raise ValueError("Expected an output .glb path")
scene = bpy.context.scene
if scene.unit_settings.scale_length != 1:
    raise ValueError("Use metres at unit scale 1")
for obj in scene.objects:
    if obj.type != "MESH" or not obj.get("tag"):
        continue
    if not obj.data.uv_layers or any(abs(s-1) > 1e-5 for s in obj.scale):
        raise ValueError(f"{obj.name} requires UVs and applied scale")
    if not obj.get("group") or obj.get("area", 0) <= 0:
        raise ValueError(f"{obj.name} needs a group and measured area")
bpy.ops.export_scene.gltf(filepath=str(dest), export_format="GLB", export_extras=True,
                          export_yup=True, export_cameras=False, export_lights=False,
                          export_texcoords=True, export_normals=True)

