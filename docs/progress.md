# NHSCP Progress

## Completed

### Sprint 1 — Foundation (2026-04-30)

#### Schema & Database
- [x] Prisma multiSchema setup (`@@schema("public")`) — all models in `public` schema
- [x] Safe manual migration strategy — only public-schema DDL applied via psql (avoids Supabase auth table drops)
- [x] `DATABASE_URL` + `pgbouncer=true` pattern established for web app (avoids prepared statement errors on port 6543 pooler)
- [x] Added `Supplier`, `ContractLine`, `SupplierStockDeclaration` models
- [x] Added `StockPipelineStatus` enum: SABS_QUEUE → SABS_PASSED_TRANSIT → IN_WAREHOUSE → ALLOCATED → DISPATCHED
- [x] Added `NATIONAL_TREASURY_OBSERVER` and `SUPPLIER_ADMIN` to `UserRole`
- [x] Added `supplierId` to `UserProfile` (links supplier portal users to their company)

#### Seed Data
- [x] 11 RT75-2025 SKUs (4 male condom Pack 200, 4 male youth Pack 144, 3 female condom singles)
- [x] 25 RT75 awarded suppliers seeded (RT75-001 through RT75-025)
  - Promed Technologies (RT75-002) — SA local manufacturer ✓
  - IHPS (RT75-003) — SA local manufacturer ✓
  - Empuma (RT75-024) — marked as operator
- [x] 233 contract lines with real RT75 unit prices (ZAR)
- [x] 9 provinces, 52 districts, 14 municipalities, 6 warehouses, 50 facilities

#### Auth
- [x] httpOnly cookie auth (replaced localStorage JWT)
- [x] Middleware guards all dashboard routes
- [x] Admin user: `admin@bathopele.co.za` / `NhscpAdmin2025!`

#### Treasury Dashboard (`/treasury`)
- [x] Server Component with 6 parallel Prisma queries
- [x] KPI cards: total units, available, in-transit, supplier declaration count
- [x] Pipeline funnel by StockPipelineStatus stage
- [x] §4 Local Content Compliance gauge (≥50% threshold)
- [x] Supplier Declaration Status panel (declaring vs pending)
- [x] Full 25-supplier table with SA manufacturer badge
- [x] Empty state design for pre-onboarding phase
- [x] Treasury View nav item added to DashboardNav
- [x] Verified in browser — renders correctly with live DB data

### Sprint 2 — Programme Multi-tenancy (2026-04-30)

#### Schema & Database
- [x] `Programme` model — contractRef, name, shortName, sector, status, contractStart, contractEnd, country, currency
- [x] `ProgrammeSector` enum: HEALTH, IT, FLEET, CONSTRUCTION, STATIONERY, SECURITY, OTHER
- [x] `ProgrammeStatus` enum: DRAFT, ACTIVE, SUSPENDED, CLOSED
- [x] `UserProgrammeAccess` junction table — per-programme role scoping
- [x] `isGlobalObserver Boolean` added to UserProfile
- [x] `programmeId String?` added to ContractLine, SupplierStockDeclaration, Order, Delivery
- [x] `stageCode String?` added to SupplierStockDeclaration (sector-specific stage routing)
- [x] ContractLine unique constraint updated: `(supplierId, productId)` → `(supplierId, productId, programmeId)`
- [x] Migration applied manually (psql, DIRECT_URL): `20260430000001_add_programme_model`
- [x] RT75-2025 Programme record seeded (`prog_rt75_2025`, sector: HEALTH, status: ACTIVE)
- [x] 233 existing ContractLines backfilled with `programmeId = 'prog_rt75_2025'`
- [x] Prisma client regenerated

### Sprint 3 — Stock Management (2026-04-30)

#### Inventory & Stock Receiving
- [x] Inventory page `/inventory` — per-warehouse stock view (6 hubs, active/inactive status, product/batch/qty/expiry table)
- [x] Receive Stock (GRN) form `/inventory/receive` — admin picks declaration → warehouse → qty received → expiry date → creates StockLevel record
- [x] receiveStock Server Action — validates SUPER_ADMIN role, creates StockLevel in transaction, advances declaration pipelineStatus to IN_WAREHOUSE, revalidates /inventory and /treasury

#### Live Demo Data
- Promed batch PROMED-2025-VAN-001 (75K units, Condoms Male Vanilla Pack 200) received at Batho Pele Hub — Midrand (HUB-GP-01), expiry 31 Dec 2027
- Treasury Dashboard pipeline funnel now shows 75K in "In Warehouse" stage (moved from SABS Testing)

---

## In Progress / Next Sprint

### Supplier Onboarding
- [x] Create test `SUPPLIER_ADMIN` Supabase auth user — `supplier@promed.co.za` (Promed Technologies, RT75-002)
- [x] `UserProfile` + `UserProgrammeAccess` rows seeded for supplier user
- [x] Supplier portal — `/supplier` route group (role-gated: SUPPLIER_ADMIN only)
  - Landing page: KPI strip, contract lines table, recent declarations
  - Stock declaration form: product, batch, qty, pipeline stage, SABS ref, ETA
  - Server Action `declareStock` — validates contract line membership, persists to DB
  - Redirects back to portal on submit with `revalidatePath`
- [x] End-to-end verified in browser: declaration submitted, Treasury Dashboard updated live
  - 75K units in SABS Queue visible on Treasury pipeline funnel
  - §4 Local Content gauge: 100% (Promed is SA manufacturer)
  - Supplier Declaration Status: 1/25 declaring
- [ ] Create `SUPPLIER_ADMIN` accounts for remaining 24 suppliers

### National Treasury Access
- [ ] Create `NATIONAL_TREASURY_OBSERVER` user account for actual Treasury officials
- [ ] Role-based nav (Treasury observer sees only Treasury View, not full sidebar)

### Control Tower (Dashboard) — Live Data
- [ ] Replace placeholder KPIs with real Prisma queries
- [ ] Pipeline summary widgets
- [ ] Recent order activity

### SABS Test Report Upload
- [ ] §6.2: SABS test report PDF attached to each delivery batch
- [ ] File storage via Supabase Storage bucket

### Sprint 4 — Demand Windows (2026-05-05)

#### Schema
- [x] Participant model (Province/District, contactEmail, contactPhone, active)
- [x] DemandWindow model (linked to declaration, notifyLevel, closesAt, totalAvailable)
- [x] MagicToken model (ORDER and POD types, single-use, hard-expire)
- [x] Order.facilityId made nullable (participant orders have no facilityId)
- [x] Order.participantId + Order.magicTokenId added
- [x] Delivery.magicTokens back-relation added
- [x] Migration: 20260505000000_demand_windows

#### Infrastructure
- [x] Vitest test runner added to apps/web
- [x] Token utilities (generateToken, isTokenValid, isTokenExpired, tokenExpiresAt, podTokenExpiresAt) with 11 passing tests

#### Participants Management
- [x] /participants — list with type, province, order count, active toggle
- [x] /participants/new — add province or district participant with contact info

#### Demand Windows
- [x] /demand-windows — list with response rate progress bar
- [x] /demand-windows/new — open window, select declaration + programme + notify level
- [x] /demand-windows/[id] — response tracking (ISR 60s), per-participant ordered/pending status
- [x] createDemandWindow action — creates window + one MagicToken per participant + sends Resend email + WhatsApp stub
- [x] closeDemandWindow action

#### Public Routes (no login)
- [x] /order/[token] — magic link order form (quantity + notes + submit)
- [x] /order/[token]/confirmed — order confirmation screen
- [x] /pod/[token] — digital proof of delivery form (signee name, qty received, condition)
- [x] /pod/[token]/confirmed — POD confirmation screen
- [x] Middleware updated: /order/* and /pod/* are public routes

---

### Programme Model (SaaS Multi-tenancy)
- [ ] Add `Programme` model: name, contractRef, startDate, endDate, country, currency, status
- [ ] Add `programmeId` FK to ContractLine, SupplierStockDeclaration, Order, Delivery
- [ ] ProductCategory enum expansion: ANTIRETROVIRAL, MALARIA_TREATMENT, VACCINE, MEDICAL_DEVICE, DIAGNOSTICS
