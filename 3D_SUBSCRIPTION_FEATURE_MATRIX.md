# 3D plan and entitlement controls

Configure plan revisions and customer overrides in the existing Super Admin panel. The effective policy supplies disabled keys and numeric limits through lib/offers.ts and lib/policy.ts. Existing customers without an explicit restriction retain access. Set limits before offering a restricted tier.

|Control keys|Effect|Where enforced|
|---|---|---|
|studio3d|Main studio switch, also honors offline state|Public page, model route, editor and actions. Link revocation stays available.|
|editor3d, upload3d, premium3d|Editor, uploaded geometry and premium visibility|Editor authorization, write actions and filtered room delivery|
|static3d, compare3d, four3d|Current still, comparison and additional looks|UI. Four-look entitlement also checked on shared projects and enquiries.|
|pbr3d, laminate3d, pattern3d|Material parameters, grain and layouts|UI and selected serialized project fields, including roughness, relief and patterns|
|light3d, measure3d, estimate3d, cost3d|Light controls, measurements, quantities and costs|UI. Keep confidential pricing out of public product data.|
|furniture3d, parametric3d|Living table movement and kitchen island dimensions|UI and project validation|
|walk3d, showroom3d, animation3d|Walk controls, showroom page, recording|Walk controls in client. Server checks showroom entry and video allowance.|
|embed, share, enquiry, analytics, download, hd, rotation, pattern, media|Existing related controls|Combined with 3D policy. Video also requires watermark-free output.|

|Limit|Default when unset|Scope|
|---|---:|---|
|scenes3d|100|Distinct tenant scenes including drafts on creation, published count and public listing on delivery|
|models3d|30|Distinct uploaded models. Duplicated scenes can share one model.|
|modelMB|8 MiB|Incoming model body, hard maximum 16 MiB and independent parsing budgets|
|storage3d|100 MiB|Stored encoded models including base64 overhead. Excludes project, thumbnail and revision storage.|
|projects3d|500|Active shared designs with a hard maximum of 500. Expired records are pruned on new shares.|
|pixels3d|3840|Export width in pixels. Image options depend on HD access. Recording checks the requested canvas width.|
|animations3d|30|Monthly authorized recording attempts, including failed encodes|
|showrooms3d|Single directory|Zero disables entry. Positive values currently enable one published-room directory.|

## Boundaries

Tenant-scoped writes take a transaction lock before reading quotas. The project API validates published SKUs, scene revision, project shape and selected entitlements. A downgrade can hide rooms and block shared links without deleting stored content. Browser-local saves are limited to 18 recent copies per room and are outside the active link allowance.

Local controls and client image sizes are presentation limits. Anyone with model access can inspect rendered resources. Do not sell browser rendering as copy protection or rely on client events for billing. Enforcing export dimensions and recording credits independently of the browser requires server-rendered output and an authenticated metering service. No subscription price, plan assignment or billing provider was changed by this release.
