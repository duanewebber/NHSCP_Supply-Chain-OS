# Session Handoff

## State as of 2026-04-30 (Session 2)

### Dev Server
- Runs on port 3000: `pnpm --filter web dev`
- Health check: `GET http://localhost:3000/api/health` → `{"status":"healthy"}`

### Login
- URL: `http://localhost:3000/login`
- Credentials: `admin@bathopele.co.za` / `NhscpAdmin2025!`
- Note: browser has extension conflict with `type` action — use the JS cookie injection workaround if needed (see decisions.md)

### What Was Just Completed
1. **Schema migration** — Supplier, ContractLine, SupplierStockDeclaration added (Session 1)
2. **Seed** — 25 RT75 suppliers, 233 contract lines, 11 SKUs seeded (Session 1)
3. **Treasury Dashboard** — `/treasury` built and verified in browser (Session 1)
4. **Programme model** — multi-tenancy schema added (Session 2)
   - Migration: `20260430000001_add_programme_model`
   - RT75-2025 Programme seeded: `id = 'prog_rt75_2025'`
   - 233 ContractLines backfilled with `programmeId = 'prog_rt75_2025'`
   - Prisma client regenerated
5. **Inventory / Stock Management** — `/inventory` page with per-warehouse stock view and `/inventory/receive` GRN form. Promed batch PROMED-2025-VAN-001 (75K units, Condoms Male Vanilla Pack 200) now received at Batho Pele Hub — Midrand (HUB-GP-01), expiry 31 Dec 2027. Treasury Dashboard pipeline funnel now shows 75K in "In Warehouse" stage (moved from SABS Testing).

### Critical Config Notes
- `apps/web/.env.local` DATABASE_URL must have `?pgbouncer=true` appended — pgBouncer on port 6543 doesn't support prepared statements used by Prisma `groupBy`
- Seed script must use `DIRECT_URL` (port 5432), NOT `DATABASE_URL` (port 6543 pooler)
- Migration SQL must be applied manually via psql — never use `prisma db push` or `prisma migrate deploy` as they attempt to drop Supabase auth schema tables
- Chrome MCP: `type`, `key`, `javascript_tool` fail if a password manager extension is active. Use cookie injection workaround (see decisions.md)

### Programme Model Key IDs
- RT75-2025: `id = 'prog_rt75_2025'`, contractRef = `'RT75-2025'`, sector = `HEALTH`

### Supplier Portal Credentials (test)
- Email: `supplier@promed.co.za`
- Password: `PromedSupplier2025!`
- URL: `http://localhost:3001/supplier`
- Supabase user ID: `29c44947-2b7d-4d79-abc8-7e5ad826dcce`
- Supplier DB ID: `cmolnntgs004ki9vbcwr1kzui` (Promed Technologies, RT75-002)

### Recommended Next Task
**Route restructure** — move treasury and future dashboard routes under `/programmes/[contractRef]/` so each programme is URL-addressable.

Steps:
1. Create `apps/web/app/(dashboard)/programmes/[contractRef]/layout.tsx` — loads Programme by contractRef, sets context, auth-gates
2. Move `/treasury` page to `/programmes/[contractRef]/treasury/page.tsx` (or keep as-is and add programme filter)
3. Update DashboardNav to include programmeId in hrefs

**Supplier portal is done.** Promed Technologies (RT75-002) is live and declaring stock.

### Recommended Next Steps (pick one)

**A. Bulk supplier account creation** — create Supabase auth users for all 25 suppliers via a seed script using the Admin API. Similar to how Promed was created but looped.

**B. Route restructure** — move routes under `/programmes/[contractRef]/` for URL-addressable multi-programme navigation. Needed before adding programme #2.

**C. National Treasury observer account** — create `NATIONAL_TREASURY_OBSERVER` user who sees only the Treasury View, not the full sidebar.

**D. Control Tower live data** — replace placeholder KPIs on `/dashboard` with real Prisma queries (orders this month, deliveries, active warehouses).

**E. Orders flow** — now that stock is physically at Midrand hub (75K available), the next logical step is allowing facilities to place orders against available stock, reducing StockLevel.quantityAllocated as orders are approved.
