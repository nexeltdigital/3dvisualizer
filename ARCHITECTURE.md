# Forma room studio

Next.js App Router serves the editor, embed and admin. TypeScript and Zustand keep history local. A server-only Prisma repository reads PostgreSQL. Auth.js credentials and server role checks gate management. Private photos stay in browser memory until submitted for analysis or explicitly shared. A separate internal FastAPI service decodes images and runs semantic segmentation and OpenCV geometry. Failed analysis opens the same manual editor used by staff.

## Rendering contract

Coordinates are normalized to the uncropped image, top left origin. A quad maps the corners of a measured rectangle clockwise from top left. Its extents can lie outside the image. Polygons and optional monochrome masks define visibility independently. Black holes exclude furnishings. Width and height are millimetres, angle is degrees.

```json
{"id":"living-room","name":"Studio","category":"Living Room","image":"/rooms/studio.webp","surfaces":[{"id":"floor","name":"Floor","polygon":[[0,0.6],[1,0.6],[1,1],[0,1]],"quad":[[0.2,0.6],[0.8,0.6],[1,1],[0,1]],"width":4000,"height":3000,"angle":0,"mask":"/rooms/floor.png","light":0.72}]}
```

Solve the eight homography coefficients per rectangle. A Three.js full-screen pass projects photo pixels into surface millimetres. Rotate and offset before evaluating pattern, grout and repeated tile UV. Modulate albedo using normalized local luminance or an authored shadow map. Clip each pass by its visible mask. Use the same transforms for picking, editing, comparison and full-resolution export. Keep UI outside the render buffer.

## Assets

Start with an original photorealistic living room, hand-checked masks for floor and two walls, measured perspective anchors and locally reusable tile swatches. Use original generated imagery or documented CC0 sources with provenance in ASSETS.md. Do not use the reference site's media. Review model weight terms independently of code before commercial deployment.
## Runtime and coordinate conventions

The normalized types live in lib/types.ts. Write-time schemas live in lib/validation.ts. Positive X points right and positive Y points down in image space. For polygon bounds and pins a value of one is the right or bottom edge. Projective control points can be outside this interval. The editor stores a measured rectangle independently from the visible contour. A source mask is a white-on-black raster multiplied by the polygon. Its holes are the occlusion mask, including disconnected pieces. A grayscale shadow map can replace the source luminance. The light reference is normalized to 0–1 for a typical midtone in the original surface. A pin is an optional normalized control location. The vp field holds an estimated normalized vanishing point.

A design is keyed by the room's stable surface keys. Each entry identifies a product SKU and its installation options. The renderer solves an 8-by-8 linear system with partial pivoting. It lifts normalized screen position to homogeneous coordinates and divides by the third component in the fragment shader. Tile rotation, offset, scale and grout are evaluated in millimetres. Repeated UVs and cell coordinates drive deterministic variation. Texture gradients and the pixel footprint soften grout edges. Each surface is an independent draw pass. The browser displays the source photo and a WebGL canvas whose unpainted pixels have zero alpha. Export repeats the passes at source resolution into an offscreen target before flattening the result.

The panorama route uses ray-plane intersections instead of a flat photo homography. In this mode width is the positive camera-to-plane distance in millimetres. For a vertical plane height is its heading in degrees relative to the center of the panorama. A surface mask partitions the equirectangular image. The baked panorama is viewed from inside a sphere with longitude wrapping. The panorama editor is client-only and is separate from the share serialization contract.

## Persistence and trust boundaries

The public catalog is a projection of published rows. Administrative endpoints read the current user role from PostgreSQL after validating the Auth.js session. Uploaded product media is scoped to one company. Images are private until referenced by published content. See MULTI_TENANCY_SECURITY.md for Stage 2A checks. Customer photo uploads are transient unless explicitly shared. A share stores the room snapshot and a row per selected surface. Public reads require the random token and an unexpired record. Product identity is resolved by SKU. Changes to the master catalog can affect a restored visualization.

The Python service uses a cached, pinned UPerNet model. It returns lossless PNG masks, convex hulls, interior marker locations, estimates of brightness and perspective, and class confidence. GrabCut adds a narrow foreground/background refinement step. Mask editing modifies a binary working canvas whose state is recorded as an immutable history entry at the end of a stroke. Inference is serialized per worker. The rendering loop makes no segmentation requests.
