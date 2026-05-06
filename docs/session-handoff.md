# Session Handoff

## State as of 2026-05-05 (Sprint 4)

### Dev Server
- Runs on port 3000: `pnpm --filter web dev`
- Login: `admin@bathopele.co.za` / `NhscpAdmin2025!`
- Supplier portal: `supplier@promed.co.za` / `PromedSupplier2025!`
- Health check: `GET http://localhost:3000/api/health` → `{"status":"healthy"}`

### What Was Just Completed (Sprint 4)
- Schema: Participant, DemandWindow, MagicToken models added
- Migration: `20260505000000_demand_windows` (apply via psql — see below)
- Vitest added with 11 passing token utility tests
- /participants — manage provinces/districts that receive demand window notifications
- /demand-windows — create ordering windows, track response rate in real-time
- /order/[token] — public magic-link ordering (no login) for participants
- /pod/[token] — public digital POD signing for delivery confirmation
- DashboardNav: Demand section added (Participants + Demand Windows)

### Critical Config Notes
- DATABASE_URL: port 6543 with `?pgbouncer=true`
- DIRECT_URL: port 5432 (for migrations and seeding)
- RESEND_API_KEY: needed for email notifications (optional in dev — notifications silently skip on missing key)
- NEXT_PUBLIC_APP_URL: set to production URL for magic link emails

### Applying the Migration

**The migration has NOT been applied to the live database yet.** Run:

```bash
psql "$DIRECT_URL" -f packages/database/prisma/migrations/20260505000000_demand_windows/migration.sql
```

Verify:
```bash
psql "$DIRECT_URL" -c "\dt" | grep -E "Participant|DemandWindow|MagicToken"
```

### Programme Model Key IDs
- RT75-2025: `id = 'prog_rt75_2025'`, contractRef = `'RT75-2025'`, sector = `HEALTH`

### Supplier Portal Credentials (test)
- Email: `supplier@promed.co.za` / Password: `PromedSupplier2025!`
- Supabase user ID: `29c44947-2b7d-4d79-abc8-7e5ad826dcce`
- Supplier DB ID: `cmolnntgs004ki9vbcwr1kzui` (Promed Technologies, RT75-002)

### Recommended Next Steps

**A. Apply migration** — run the SQL above against your Supabase project.

**B. Seed participants** — add 9 province participants (one per SA province) and district participants via /participants/new or a seed script.

**C. Test the full flow** — advance a declaration to SABS_PASSED_TRANSIT, open a demand window at /demand-windows/new, click the magic link to place an order.

**D. Dispatch + POD integration** — modify the `dispatchOrder` server action to create a POD MagicToken on the delivery so that /pod/[token] receives real tokens. Currently POD tokens must be created manually or seeded.

**E. Bulk participant import** — CSV upload for all 52 districts.

**F. Demand window analytics** — aggregate units requested vs available, per-province breakdown.

### Branch
`feat/sprint4-demand-windows` — ready for PR or merge to main.
