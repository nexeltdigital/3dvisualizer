# Workspace boundaries

Resolve a canonical company slug in the control plane. A slug identifies the requested workspace and never grants access. Reject unknown or inactive tenants. Verify Auth.js credentials, user activity and session generation, then re-read membership, role and permission grants on the server. Scope database transactions to a restricted PostgreSQL role and a transaction-local tenant setting. Include tenant ownership in business keys, related foreign keys and writes. Public reads project published records. Protect uploads with membership checks until they are used in visible catalog data.

Platform authority and company permissions are separate. Support sessions must be deliberate, attributable, time limited and visibly marked. Owners receive one-use invitations instead of administrator-chosen passwords. Never log invitation secrets, password hashes or raw session tokens.

Test two companies using identical SKUs and scene identifiers, cross-company admin reads, media, write denial, team roles, public sharing, status changes and platform access. Keep backups out of public assets and deployment archives.

## Review checklist

| Boundary | Enforcement | Verification |
| --- | --- | --- |
| User identity | Auth.js checks a password hash, active account and session generation. Password and platform-role changes increment the generation. | Sign in again after rotation. Verify the old session loses access. |
| Workspace | Resolve an active slug, check membership and permissions, then use a scoped transaction. Tenant-owned rows have forced RLS. | Run tests/workspaces.spec.ts against an isolated server and database. Check both missing filters and foreign tenant IDs. |
| Company management | Company owners can grant company roles. Only platform super admins change platform authority or company status. | Exercise cross-company reads and writes, direct platform API calls and disabled memberships. |
| Public catalog | Published resources are intentionally public. Unpublished media requires a grant. Saved designs use company-scoped share links. | Check another company's asset both by its original URL and by substituting the slug. |
| Support | A 15-minute, actor-bound HTTP-only cookie authenticates an audited read-only grant. A new grant ends the actor's previous one. | Verify writes fail, then end the session and verify reads fail. |
| Scheduled work | The expiry sweep enumerates companies and binds one restricted transaction per company, including inactive companies. | Review deletion predicates and expiry times in a disposable database. |

The application server is trusted to set the correct transaction-local tenant value. RLS catches missing filters within a scoped transaction. A compromised process with control-plane privileges can change scope. Keep database credentials off clients and use a separate non-owner runtime role in deployment. Company isolation does not restrict access to the bundled sample images in public/.
