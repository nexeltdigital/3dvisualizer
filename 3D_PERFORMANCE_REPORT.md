# Local 3D performance

Measured on the Windows development host on 21 December 2026 with the production webpack build, loopback HTTP and a 1440 × 900 headless viewport. Other test browsers were active. Times are observations from individual runs. They do not establish network service levels or sustained GPU frame rates.

|Original model|GLB bytes on disk|Editable targets|Warm navigation to ready in Chrome|
|---|---:|---:|---:|
|Kitchen|1,235,624|31|547 ms|
|Living room|723,780|24|793 ms|
|Bedroom|516,780|17|720 ms|

The warm sequence opened living, bedroom and kitchen on the verification server before the final tour patch. The first kitchen visit in the same suite took 3,525 ms. With simultaneous browser benchmarks in the final run, the same sequence took 5,299, 3,113 and 2,037 ms. Ready means the canvas reports geometry available. Textures can still arrive. Capture waits for pending material work.

|Final kitchen probe|Chrome 158.0.8127.108|Edge 159.0.4402.55|
|---|---:|---:|
|Hardware path|AMD Radeon Vega 8 via D3D11|SwiftShader software Vulkan|
|Time to ready|4,259 ms|3,152 ms|
|Canvas pixels|864 × 834|604 × 583|
|Model resource transfer|101,361 bytes|101,361 bytes|
|Model request duration|262 ms|87 ms|
|Animation callbacks during tour|181 in 3.014 s|9 in 3.460 s|

The benchmark counted requestAnimationFrame callbacks in the page while the camera tour was active. Chrome visibly changed the view. Edge showed only five callbacks in 3.50 seconds in the first run. The software-specific Auto setting reduces resolution and shadow size. Edge remained slow and a timed screenshot comparison returned identical pixels. A separate test paused the tour after 3.374 seconds and confirmed a different view. Zoom also changed pixels. Prefer hardware acceleration for live use. The 2D visualizer remains available. The development kitchen cold start took 92.137 s including compilation.

## Implemented controls

- Request one room model at a time. Dynamically load the engine. Cache texture source promises during a scene and release renderer resources on unmount.
- Coalesce draws and reuse the sun shadow map until scene geometry or visibility changes. Keep 1024 pixel shadows on regular hardware and use 512 on detected software renderers.
- Auto caps pixel ratio at 1 on narrow canvases, 1.35 on larger canvases and 0.7 on detected software rendering. Explicit quality settings also exist.
- Export using a temporary render size, then restore the canvas. The final production build compiled in 27.8 seconds with an additional 8.3 seconds in the Next TypeScript step.

## Before wider rollout

Profile actual frame presentation and memory under sustained movement, repeated room switching, 4K exports and multiple simultaneous clients. Collect mobile thermal, slow network, p50 and p95 timings. Check GPU context loss and recovery on target devices. High-resolution render jobs, object storage for large models, a CDN, mobile LOD packs and precompressed texture delivery remain open. The current small model collection and base64 database storage do not establish capacity at enterprise scale.
