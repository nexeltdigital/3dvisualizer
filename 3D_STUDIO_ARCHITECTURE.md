# Studio audit and architecture

The App Router serves a multi-tenant Next application. Studio, Viewport, renderer, projection and shader form a coupled photo compositor. Panorama uses a separate spherical view. Keep both independent. The Python service handles photo segmentation only. PublicStudio reads published records through resolveCompany, policy and scoped transactions. Workspace and Platform have separate membership and audited master paths. Product application already includes Cabinet, Wardrobe, Countertop and Kitchen Backsplash. The sample has only one Cabinet laminate. Never infer permission to use unrelated flooring as cabinetry.

The new client loads a scene on demand. Direct Three.js uses the installed r183 loader and controls, avoiding a second renderer abstraction and React reconciler dependency. React owns serializable configuration. The imperative renderer owns transient camera movement, GPU lifetime and hit tests. Existing Zustand photo state stays separate. Consider Fiber and Drei only if component-level scene composition outweighs their extra integration. WebGL2 is the target. No mandatory WebGPU or paid service.

Use a separate public tenant route, a guarded embed entry, and a shared editor behind existing workspace access or master authorization. Reuse product records, settings, current plan resolution, CRM and event auditing. Prefer additive tenant-scoped versioned keys to schema reset. Validate externally supplied state, cap sizes and check policy before returning or persisting data. Expose licensed sample geometry as public delivery assets only. Private projects and configuration require separate authorization. Browser rendering cannot enforce DRM.

New code must stay out of the legacy initial bundle. Test Chrome desktop and phone-sized viewports, pixels and state. Physical phones, other browsers and commercial deployment require independent verification.

