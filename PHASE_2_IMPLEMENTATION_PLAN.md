# SaaS implementation gates

1. Stage 2A preserves regression baselines, migrates the existing studio, isolates company data, implements platform and workspace permissions, company lifecycle controls, invitations, audit and support access. Require two-company tests, TypeScript, production build and visual comparisons.
2. Stage 2B adds the plan builder, authoritative entitlements, atomic quotas and manual lifecycle controls. Verify concurrent limits and expiry policies.
3. Stage 2C brings the advanced editor, draft publishing, library copying and media workflows into that permission model. Test tenant-safe imports and editor parity.
4. Stage 2D adds full white-label publishing, integrations, QR management, consent-aware CRM and analytics.
5. Stage 2E adds verified Razorpay events, finance, domains, API keys, webhooks and support.
6. Stage 3 adds AI credit accounting around the existing local inference service. Stage 4 covers advanced panoramas and scale validation.

Each stage is tested before beginning the next. The earlier single-company dashboard work is retained separately for integration at 2C.