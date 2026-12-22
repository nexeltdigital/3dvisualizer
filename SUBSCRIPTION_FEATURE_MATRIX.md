# Commercial feature matrix

| Capability | Authority in Stage 2A | Subscription gate |
| --- | --- | --- |
| Public published catalog | Active workspace | 2B policy and 2D branding |
| Product and room management | Workspace grants | 2B limits and 2C editing |
| Member and custom role management | Team permission | 2B seat limits |
| Support access | Approved platform staff with a reason | Platform oversight |
| Billing and API permissions | Reserved permission names | 2B lifecycle and 2E integrations |
| Published price lists, paid features and quotas | Unavailable | 2B plan records |
| AI credits and queue | Unavailable | Stage 3 |

No subscription price, paid state, quota balance or payment outcome is assumed in Stage 2A.

## Stage 2B configuration contract

The following are planned controls. Configure values on published plan revisions and record authorized company overrides with dates and an audit reason. Keep money in minor units with an explicit currency. Retain the agreed price with each subscription.

| Plan inputs | Server decision | Verification before enabling |
| --- | --- | --- |
| Monthly, quarterly and annual prices, setup fee, currency and trial duration | Use the agreed plan revision, price and dates | New revisions leave existing contracts intact |
| Product, room, team and custom domain limits | Reserve capacity in the write transaction, including imports and copies | Concurrent requests at the last slot, failed import rollback |
| Storage bytes | Count committed originals and derivatives, reserve space for uploads | Reject over-limit uploads and release failed reservations |
| Monthly AI credits and API requests | Track events by workspace and billing period | Retry, concurrency and period rollover |
| Export resolution, watermark and support level | Apply output policy and route support requests | Direct requests cannot exceed the configured tier |
| 2D viewer, AI upload, advanced editor, 360 viewer, product comparison and before/after | Gate entry points and the corresponding operations | A disabled feature remains unavailable through a direct API call |
| HD downloads, branding, white label, domains, embedding and QR generation | Apply publishing policy by company | No other workspace's branding or host mapping is reused |
| Advanced analytics, leads, bulk import, API, webhooks and shared room or texture libraries | Require both a user permission and an enabled entitlement | Downgrades remove access without altering the shared original |

Keep company suspension independent of subscription status. Model trial, active, past due, grace period, suspended, expired and cancelled states. Configure retention and allowed owner billing and export operations explicitly. Retain data on expiry. Verified payment events and deduplication are Stage 2E work.
