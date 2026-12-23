# Workspace boundaries

Resolve a canonical company slug in the control plane. A slug identifies the requested workspace and never grants access. Reject unknown or inactive tenants. Verify Auth.js credentials, user activity and session generation, then re-read membership, role and permission grants on the server. Use the scoped Prisma client for workspace queries. Include tenant ownership in business keys, related foreign keys and writes. Public reads project published records. Protect uploads with membership checks until they are used in visible catalog data.

Platform authority and company permissions are separate. Support sessions must be deliberate, attributable, time limited and visibly marked. Owners receive one-use invitations instead of administrator-chosen passwords. Never log invitation secrets, password hashes or raw session tokens.

Test two companies using identical SKUs and scene identifiers, cross-company admin reads, media, write denial, team roles, public sharing, status changes and platform access. Keep backups out of public assets and deployment archives.

## Review checklist

| Boundary | Enforcement | Verification |
| --- | --- | --- |
| User identity | Auth.js checks a password hash, active account and session generation. Password and platform-role changes increment the generation. | Sign in again after rotation. Verify the old session loses access. |
| Workspace | Resolve an active slug, check membership and permissions, then use a scoped transaction. The scoped client constrains tenant queries and validates writes. | Run tests/workspaces.spec.ts against an isolated server and database. Check both missing filters and foreign tenant IDs. |
| Company management | Company owners can grant company roles. Only platform super admins change platform authority or company status. | Exercise cross-company reads and writes, direct platform API calls and disabled memberships. |
| Public catalog | Published resources are intentionally public. Unpublished media requires a grant. Saved designs use company-scoped share links. | Check another company's asset both by its original URL and by substituting the slug. |
| Support | A 15-minute, actor-bound HTTP-only cookie authenticates an audited read-only grant. A new grant ends the actor's previous one. | Verify writes fail, then end the session and verify reads fail. |
| Scheduled work | The expiry sweep enumerates companies and binds one scoped transaction per company, including inactive companies. | Review deletion predicates and expiry times in a disposable database. |

MySQL isolation depends on application code. The scoped client adds tenant predicates to top-level model queries and rejects cross-company writes, nested relation writes and changes to audit entries. Compound foreign keys constrain tenant-owned relations. Direct control-plane calls, raw SQL and nested reads require separate review. Avoid traversing from a global identity to unrelated workspaces. Keep credentials on the server and use a dedicated runtime account. Bundled public samples are shared.
