# Customer administration parity

Before the upgrade, platform roles alone could access company profiles and aggregate usage. Support could inspect a catalog with a reason. The other operations below required separate membership. The last column identifies the shared implementation targeted by the upgrade.

| Customer module | View | Create | Edit | Delete | Duplicate | Import | Export | Publish / unpublish | Configure or toggle | Platform route or component |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Overview | yes | — | — | — | — | — | — | — | — | Workspace counts and previews |
| Products and texture faces | yes | yes | yes | yes | yes | CSV | JSON | both | dimensions, finish, URLs, applications | Admin product form |
| Categories, collections, brands | yes | yes | rename | — | — | via products | references | — | — | Admin taxonomy form |
| Room categories | yes | yes | rename | — | — | via room | references | — | — | Admin taxonomy form |
| Room scenes | yes | yes | yes | yes | added | image | JSON | both | surfaces | Admin and Editor |
| Surface editor | yes | yes | yes | yes | via room | mask, shadow | JSON | via room | polygons, brush, corners, perspective, size, light, angle | Editor |
| Media | yes | upload | — | — | — | multiple | path | via use | — | Admin media library |
| Saved designs | open | public | — | yes | — | — | link | — | retention | Admin |
| Customer enquiries | yes | public | — | yes | — | — | — | — | — | Admin |
| Website integration | yes | markup | origin | — | — | — | iframe, JS | — | allowed origins | Admin |
| Settings | yes | — | yes | — | — | — | catalog | — | brand, retention, upload size | Admin |
| Team | yes | invite | roles | revoke invitation | — | — | — | — | disable, grants | WorkspaceBar |
| Roles and workspace log | yes | custom role | grants | — | — | — | — | — | permissions | WorkspaceBar |
| Password and sign-out | self | — | self | — | — | — | — | — | self | Identity stays with the actual user |

A dash means the original customer application did not offer the operation. A platform operator must never retrieve or set a customer password through the shared workspace. See SUPER_ADMIN_TEST_REPORT.md for verified coverage and exclusions.



## Delivered master workspace

The selected workspace now mounts WorkspaceBar, Admin, Editor and the existing catalog services. Product and room mutations, taxonomy edits, image uploads, config changes, saved link removal and enquiry removal all use the explicit master route with the same validation and permission checks. Platform Super Admin can manage a company without being listed as a member. Support and Finance cannot enter this mode.

| Previously missing | Current access |
| --- | --- |
| Selected company | Persistent name and slug, global return, selector, recent active companies and Open visualizer |
| Products and textures | Existing form, upload, create, edit, duplicate, bulk publish or unpublish, delete, preview, import, export and confirmed cross-company draft copy |
| Rooms and editor | Existing editor, duplicate, preview, draw and erase, dimensions, rotation, perspective, scale, mask, shadow, lighting and occlusion, independent sample assignment |
| Settings and integration | Brand, logo, primary color, default product and room, watermark, retention, upload cap, allowed origins, iframe and widget |
| Team and users | Existing invite, membership, role, account disable and workspace log controls. Promote another owner before demotion. Platform users remain separate. |
| Customer operations | Account state, commercial agreement, policy, limits, receipts, CRM status, notes and assignment, domains and history |
| Global directory | Customer, product, scene, membership, subscription and usage views with links into the selected workspace |

Access is subject to active company status, authenticated role and feature gates. A suspended or archived company can be restored through Companies. The master view does not expose customer passwords. See the test report for operations that were not exercised end to end.
