# Stage 2A data design

Tenant identifies the company and lifecycle status. User holds identity and optional platform authority. TenantMember associates an identity with a workspace role or custom permission set. Invitations store a digest, expiry and intended email. A support grant binds an authenticated platform actor and a reason to one company. Platform audit entries are separate from company audit records.

The migration creates the default tenant before backfilling existing products, product faces, taxonomies, room categories, rooms, surfaces, masks, versions, settings, media, saved designs, enquiries, import jobs and audit records. It retains the original SKU, room identifier and share URL. Composite keys scope reusable business identifiers to a company. Database policies protect descendant rows as well as parent records.

Future plans, subscriptions, usage counters and payment events belong to the later release gates. Avoid repurposing active account status as a payment state.

## Migration order

| Migration | Responsibility |
| --- | --- |
| 202612160001_init | Original catalog, rooms and customer interactions |
| 202612160002_management | Management metadata, versioning, assets and audit history |
| 202612170001_workspace | Default workspace, identity grants, scoped keys, tenant foreign keys and forced row policies |

The workspace migration runs in one PostgreSQL transaction. Pre-existing tenant-owned rows receive the internal ID `default` during the change. The public slug is `forma`. New operations derive their scope from an authorized workspace. After deployment the bootstrap seed verifies the existing administrator before assigning the first platform role. Keep the database archive and previous code together for recovery.

Platform records and identity records remain outside tenant RLS. The server uses the control connection for those records and switches to the restricted role for business data. The platform dashboard measures uploaded media bytes from the stored data, original and thumbnail columns. That number excludes inline images, static sample assets, indexes and database overhead. It is not a billable storage counter.
