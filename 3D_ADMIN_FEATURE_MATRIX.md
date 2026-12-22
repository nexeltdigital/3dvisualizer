# 3D administration

|Operation|Company team|Super Admin|Boundary|
|---|---|---|---|
|Open editor|Company login, /app/forma/3d-scenes|Platform login, /super-admin/3d-scenes?company=forma|Substitute a real company slug. Room view and edit rights required. Support access is read only and excluded from this editor.|
|Choose room|Tenant library, built-in room or custom draft|Same editor in selected tenant|The four shared originals ship with the application. Tenant edits produce scoped records.|
|Import model|Create and media grants|Selected workspace|A single geometry buffer, UVs and normals required. External files, extensions, skins, animations and image textures rejected.|
|Map surfaces|Pick part and set name, application, group, SKU, area, rotation, scale and visibility|Same|Check product compatibility, metric area and real UVs before publishing.|
|Preview and configure|Camera, light, saved views, thumbnail and premium setting|Same|Preview live opens the published version. Draft changes stay in the editor.|
|Publish and default|Publish grant|Same|Published revision history is stored per scene. Restore one of the latest ten versions and publish again.|
|Duplicate or remove|Create or delete grant respectively|Same|Published removal needs publish rights. Keep at least one scene. Removing the last scene using a custom model releases its stored bytes.|
|Analytics|Aggregate events with analytics rights|Selected workspace|Client events can be incomplete or duplicated. Use these for product insights only.|
|Enquiries|Existing CRM and associated project data|Existing customer management|Consent required. The reference and scene summary are in the message. A separate setting stores the configuration.|
|Plans and overrides|Use the allowed controls|Manage flags and quotas in existing plan and customer controls|See [subscription matrix](3D_SUBSCRIPTION_FEATURE_MATRIX.md).|

## Operator check

1. Sign in at /company/login. Open the 3D editor, duplicate a built-in scene using a unique lowercase slug and save a draft.
2. Pick the floor, set its application to Floor and choose a published product. Confirm the area with the model author. Set the starting camera, then save and reopen the draft.
3. Check the public URL in a separate browser before and after publishing. Test surface selection, a saved link and a PDF. Unpublish to remove public access.
4. In /super-admin open a customer and inspect the same scene with the correct company selected. Check the audit trail before changing any limits.

## Scope

The global samples are managed through source assets. A self-service global marketplace, bulk propagation, independent asset approval queue, live multi-editor conflict resolution and per-customer rendering worker dashboard remain open. Coordinate edits to avoid overwriting another editor's changes. Branding, product permissions and origins come from existing tenant settings. There is no separate 3D theme builder. The CRM does not automatically email a render or show a one-click 3D replay. Remove linked configuration records as part of lead retention and deletion procedures.
