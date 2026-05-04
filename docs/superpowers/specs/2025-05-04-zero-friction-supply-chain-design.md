# Zero-Friction Health Supply Chain Platform — Design Spec
**Date:** 2025-05-04  
**Pilot:** NHSCP · Eastern Cape · Provincial + District procurement  
**Stack:** Next.js · Prisma · Supabase (existing)

> **Platform identity:** This is not an NHSCP-specific tool. It is a **product-agnostic health supply chain platform** that happens to be piloted with condoms in the Eastern Cape. Every architectural decision must hold for ARVs, PPE, vaccines, surgical consumables, or any other health commodity or service programme.

> **Corporate structure:**
> - **Batho Pele Group** = Platform owner. They build, own and operate the SaaS platform.
> - **Empuma Batho Pele JV** = A joint venture (including Batho Pele Group) awarded part of the RT75-2025 National Treasury transversal contract. They are **Operator #1** — the first programme run on the platform.
> - **Other RT75-2025 awardees** = Up to 24 other companies awarded portions of RT75-2025. Currently managing with spreadsheets and email. Every one of them is a potential operator on the platform.
> - **The opportunity:** If Batho Pele Group captures even half the RT75-2025 awardees as platform operators, they own the digital backbone of the entire national condom programme — and NDoH/Treasury get unified visibility across all operators for the first time.

---

## 1. North Star — Five Principles

Every feature must pass all five tests before it ships:

| Principle | Test |
|-----------|------|
| **Visible** | Does it make something more visible to any stakeholder, in real time, without them asking? |
| **Trustable** | Does it create a verifiable, timestamped, auditable record? |
| **Scalable** | Would it work for 9 provinces and other programmes without changing code? |
| **Zero Friction** | Can a participant complete the action in 2 taps or less, on any phone, with no login? |
| **Zero Effort** | Does the platform do the work, not the human? |

If a feature fails any test, redesign it until it passes all five.

---

## 2. Platform Strategy — The RT75-2025 Land & Expand Play

### Phase 1 — Prove it (EC Pilot, Empuma Batho Pele JV)
Empuma Batho Pele JV runs their Eastern Cape allocation of RT75-2025 through the platform. Every supply chain step — supplier declarations, POs, SABS tracking, shipment, demand windows, digital POD, auto-reporting — is live and working. NDoH and Treasury can see real programme data in real time for the first time.

### Phase 2 — Expand within RT75-2025
Batho Pele Group approaches the other 24 RT75-2025 awardees: *"We built the infrastructure. Use it. Pay a monthly operator fee. Your reporting obligations to NDoH and Treasury are automatically met."*

The pitch writes itself:
- Zero reporting effort — platform generates NDoH/Treasury reports automatically
- Donor-ready impact dashboards included
- No IT department needed — magic links, no software to install
- NDoH/Treasury will start asking why other awardees aren't on it once they see the unified view

**NDoH/Treasury as an accelerant:** Once they have a unified dashboard across 5+ operators, they will informally (and eventually formally) push all RT75-2025 awardees toward the platform. Government loves consolidated visibility.

### Phase 3 — Expand beyond RT75-2025
- Other health commodity contracts (ARVs, PPE, vaccines)
- Other African health ministries facing the same supply chain visibility problem
- Donor-mandated platform adoption (PEPFAR, Gates require outcome data — platform delivers it)

### The moat
Once an awardee is on the platform, their historical data, their supplier relationships, their participant contacts, and their donor reporting are all inside the system. Switching back to email and spreadsheets means losing all of that. The platform gets stickier with every delivery completed.

---

## 3. The Commercial Engine

The platform's ultimate purpose is to **make donor funding flow through health supply chain programmes** by providing what no other distributor can: measurable, real-time, verifiable proof of impact — across any health commodity.

Donors (PEPFAR, Gates, USAID, etc.) currently face:
- No last-mile delivery proof
- Backwards-looking quarterly reports
- No quality assurance visibility
- Inability to attribute impact to their specific funding
- No way to fund across multiple commodity types through one trusted channel

The platform gives them:
- Digital POD from every facility, timestamped, per programme
- Live donor dashboard: units funded → delivered → consumed → beneficiaries reached
- Cost per unit and cost per beneficiary, calculated automatically
- SABS/quality compliance certificate linked to every funded shipment
- One login to see impact across multiple programmes (condoms, ARVs, PPE — whatever they fund)

**The flywheel:** More donors fund through the platform → more programmes onboarded → more impact data generated → stronger proof of outcomes → more donors choose this channel over alternatives.

**Why Batho Pele wins as operator:** By running programmes on the platform, Batho Pele offers donors something no competitor can — a single, auditable, real-time window into how their money moves from grant to last-mile delivery. That's the competitive moat. The platform is the infrastructure that makes Batho Pele the preferred operator for any health commodity programme in South Africa and beyond.

---

## 3. The Actual Supply Chain (EC Pilot)

```
Supplier logs into Supplier Portal → declares stock availability
(product, quantity, price, expiry date, SABS batch ref, offer window)
    ↓
Batho Pele reviews all supplier declarations on dashboard
→ selects supplier → places PO against declaration
    ↓
SABS sampling agent selects batch → sends to SABS lab
    ↓
SABS issues pass/fail certificate
    ↓
Supplier ships → vessel departs (Durban / PE / Cape Town)
    ↓  ← TRIGGER POINT: platform auto-fires demand window
Province + District contacts notified via WhatsApp + email (magic link)
    ↓
Province/District places order in 2 taps (no login required)
    ↓
Stock arrives → customs clearance → warehouse
    ↓
Batho Pele allocates stock → dispatches to facilities
    ↓
Facility signs digital POD → consumption reporting
    ↓
Auto-reports generated for NDoH, Treasury, Donors
```

**Visibility note:** All active supplier declarations are visible to Batho Pele at all times. NDoH/Treasury can see the aggregate pipeline (how much stock is coming, from which suppliers, at what price) without seeing commercially sensitive supplier details. This gives the programme real pipeline visibility weeks before stock ships.

---

## 4. Data Model — New Tables

The following tables are added to the existing Prisma schema. Existing tables (Product, HealthFacility, District, Order, OrderLine, Delivery, StockLevel, ConsumptionLog) remain unchanged.

**Product-agnostic design rule:** Every supply chain entity (Declaration, PO, Shipment, DemandWindow, Order) is linked to a `Programme` and a `Product`. The platform's logic never hardcodes a commodity type. Adding a new programme (ARVs, PPE, etc.) means adding data — not changing code.

### Programme
```
id, name, slug, description, commodityType (CONDOMS | ARVS | PPE | VACCINES | OTHER),
operatorId (→ Operator), active, startDate, endDate, createdAt
```
Top-level container. Everything in the platform belongs to a Programme. The pilot programme is NHSCP (condoms, EC). A second programme could be "EC ARV Distribution" or "National PPE Programme" — same platform, different Programme record.

### Operator
```
id, name, legalEntity, contractRef (e.g. RT75-2025),
contactName, contactEmail, contactPhone,
active, createdAt
```
The entity that runs Programmes on the platform. **Operator #1 is Empuma Batho Pele JV** (running the NHSCP EC pilot). Each of the other 24 RT75-2025 awardees would be a separate Operator with their own Programmes, suppliers, participants and data — fully isolated via RLS but visible in aggregate to NDoH/Treasury across all operators. Batho Pele Group (platform owner) has a super-admin role that sits above all Operators.

### Supplier
```
id, name, country, contactName, contactEmail, contactPhone,
supabaseUserId (→ auth.users, nullable — for portal login),
active, createdAt
```
25 awarded suppliers under RT75-2025. Country field supports both local and international (India, etc.). Suppliers have Supabase auth accounts so they can log into the Supplier Portal directly.

### SupplierDeclaration
```
id, supplierId, programmeId, productId, quantityAvailable, unitPrice, currency,
expiryDate, sabsBatchRef (optional — if batch already tested),
availableFrom, availableUntil,
status (OPEN | WITHDRAWN | PO_PLACED | EXPIRED),
notes, createdAt, updatedAt
```
A supplier declares stock they have available to sell. Multiple declarations can be open at once (different products, batches, or programmes). The Operator places a PO against a declaration, moving its status to `PO_PLACED`. Declarations expire automatically at `availableUntil` if no PO is placed. All active declarations are visible to the Operator; aggregate pipeline totals visible to NDoH/Treasury scoped per Programme.

### PurchaseOrder
```
id, poRef, programmeId, supplierId, productId, quantityOrdered, unitPrice, currency,
status (DRAFT | PLACED | SABS_PENDING | SABS_PASSED | SABS_FAILED | SHIPPING | DELIVERED | CLOSED),
placedAt, requiredBy, notes, createdAt, updatedAt
```

### SabsBatch
```
id, purchaseOrderId, batchNumber, sampleDate, sampleAgentName,
result (PENDING | PASS | FAIL), certificateNumber, certificateUrl,
testedAt, notes, createdAt
```
SABS certificate PDF stored in Supabase Storage, linked via `certificateUrl`.

### Shipment
```
id, purchaseOrderId, vesselName, voyageNumber,
departurePort, arrivalPort (DURBAN | PORT_ELIZABETH | CAPE_TOWN),
etd (estimated departure), eta (estimated arrival), actualArrival,
status (PENDING | IN_TRANSIT | ARRIVED | CLEARED | WAREHOUSED),
billOfLadingUrl, createdAt, updatedAt
```
When status transitions to `IN_TRANSIT`, a database trigger (or server action) auto-creates a DemandWindow.

### DemandWindow
```
id, shipmentId, programmeId, opensAt, closesAt,
notifyLevel (PROVINCE | DISTRICT | BOTH),
status (OPEN | CLOSED | CANCELLED),
totalQuantityAvailable, notes, createdAt
```
One DemandWindow per Shipment. `notifyLevel` set by the Operator — controls which Participant tier receives magic links.

### Participant
```
id, name, type (PROVINCE | DISTRICT),
parentId (→ Participant, nullable — district's parent province),
province, contactName, contactEmail, contactPhone,
active, createdAt
```
Flexible ordering entity. Handles both provincial procurement (type: PROVINCE) and district procurement (type: DISTRICT). A district Participant has `parentId` pointing to its province Participant.

### MagicToken
```
id, participantId, demandWindowId, token (UUID, unique),
used (boolean), usedAt, expiresAt, createdAt
```
One token per Participant per DemandWindow. Single-use. Expires when the DemandWindow closes. Token is embedded in the WhatsApp/email link — no login required to place an order.

### DonorGrant (future — Phase 2)
```
id, donorName, grantReference, amount, currency,
linkedPurchaseOrders (relation), startDate, endDate,
active, notes
```
Links donor funding to specific purchase orders, enabling per-grant impact reporting.

---

## 5. Supply Chain Modules

### 5.0 Supplier Portal (`/supplier`)
**Who:** Awarded suppliers (authenticated via Supabase — email/password)  
**Why:** Suppliers declare what stock they have available so Batho Pele and oversight stakeholders have pipeline visibility before a PO is placed.

**Supplier experience:**
1. Supplier logs into `/supplier` with their platform credentials
2. Sees dashboard: their open declarations, POs placed against their stock, payment status
3. Creates a new declaration: product → quantity → price → expiry date → availability window → submit
4. Declaration immediately appears in Batho Pele's stock pipeline view
5. When Batho Pele places a PO, supplier is notified via email; declaration moves to `PO_PLACED`
6. Supplier can track their PO through SABS → shipping → delivered status

**Batho Pele view of declarations:**
- Table of all open declarations across all 25 suppliers
- Columns: Supplier, Product, Quantity, Unit Price, Expiry Date, Available Until, Status
- One-click "Place PO" against any declaration — pre-fills PO form with supplier/product/quantity/price
- Total pipeline quantity visible per product: "3.2M units of Male Condoms available across 4 suppliers"

**Auth note:** Suppliers are the only external party with platform accounts. All other external participants (Province/District ordering, Facility POD) use magic links — no accounts needed.

### 5.1 Purchase Order Module
**Who:** Batho Pele internal only  
**Where:** `/orders/purchase` (new section, separate from facility orders)

Batho Pele logs POs against suppliers. Each PO tracks:
- Supplier, product, quantity, unit price
- Status progression through the supply chain
- Linked SABS batch and shipment records

UI: table of open POs with status badges, drill-down to full detail.

### 5.2 SABS Tracker
**Who:** Batho Pele logs entries; SABS sampling agent may have read-only link  
**Where:** `/orders/purchase/[id]/sabs`

For each PO, Batho Pele logs:
- Sample date and sampling agent name
- SABS result (pass/fail) and certificate number
- Certificate PDF upload → stored in Supabase Storage

Status on the PO moves automatically: `SABS_PENDING → SABS_PASSED | SABS_FAILED`

If SABS_FAILED: PO is flagged, Batho Pele notified, no shipment can be created until resolved.

### 5.3 Shipment Tracker
**Who:** Batho Pele  
**Where:** `/orders/purchase/[id]/shipment`

Batho Pele creates a Shipment record when supplier confirms departure:
- Vessel name, voyage number, departure/arrival port, ETD, ETA
- Bill of lading upload

**The auto-trigger:** When Batho Pele marks status as `IN_TRANSIT`:
1. Platform creates a DemandWindow (opens immediately, closes in 72hrs by default — configurable)
2. Generates MagicTokens for all active Participants matching `notifyLevel`
3. Fires WhatsApp + email notifications to all Participants (via Twilio / SendGrid)
4. Batho Pele sees live tracking of who has opened their link and who has ordered

### 5.4 Demand Window
**Who:** Participants (Province/District contacts) via magic link  
**Where:** `/order/[token]` (public, no login)

The magic link experience:
1. Participant taps WhatsApp link
2. Sees: product name, available quantity, ordering deadline countdown
3. Enters quantity needed → taps Submit
4. Receives WhatsApp confirmation with order reference
5. Order appears in Batho Pele's dashboard instantly

Ordering window enforced hard: after `closesAt`, the link shows "Ordering window closed" and no submission is accepted. Automated reminder sent at T-24hrs and T-4hrs before close.

Two-tier logic:
- If `notifyLevel: PROVINCE` → one Participant per province gets a link; they place one order for their province
- If `notifyLevel: DISTRICT` → each district Participant gets their own link and places independently
- If `notifyLevel: BOTH` → province gets a summary link (read-only visibility), districts each place their own orders

---

## 6. Ordering & POD Experience

### 6.1 Magic Link Order Form (`/order/[token]`)
- Public route — no authentication
- Token validated server-side: exists, not used, not expired, window still open
- Mobile-first layout, works on any browser including basic Android WebView
- Fields: quantity requested (numeric input with suggested quantity based on consumption history), notes (optional)
- On submit: creates Order + OrderLine, marks token as used, fires confirmation WhatsApp

### 6.2 Digital POD (`/pod/[deliveryToken]`)
- Public route — no authentication
- Facility staff taps link sent with delivery notification
- Sees: order reference, product, quantity dispatched
- Confirms: quantity received, condition (Good / Damaged / Short), name of receiver
- Optional: photo upload of signed paper POD
- On submit: Delivery status → DELIVERED, timestamp recorded, auto-notifies Batho Pele and Province/District

---

## 7. Stakeholder Dashboards

### 7.0 Supplier Dashboard (`/supplier`)
Supplier-facing, authenticated:
- Open declarations: status, quantity remaining, days until expiry
- POs placed against their stock: status (SABS pending / shipping / delivered)
- Historical: past POs, delivery confirmations, payment records
- Quick action: "Declare new stock availability"

### 7.1 Batho Pele — Control Tower (enhanced existing dashboard)
Full supply chain view:
- Active POs by status (SABS pending, shipping, awaiting clearance)
- Open demand windows: who has ordered vs who hasn't (with % response rate and countdown)
- Pending approvals: Province/District orders awaiting Batho Pele confirmation
- Delivery pipeline: dispatched, in transit to facilities, awaiting POD
- Alert strip: SABS failures, overdue PODs, ordering windows closing in <4hrs

### 7.2 Province / District — Order Status View
Read-only link (no login) sent with each order confirmation:
- Their order reference and quantity confirmed
- Current status (received → approved → allocated → dispatched → delivered)
- Expected delivery date
- Contact details for Batho Pele if they need to amend

### 7.3 NDoH & National Treasury Dashboard (`/treasury`)
Currently empty — to be built. This is the most powerful tool for platform adoption: once NDoH/Treasury see unified data across operators, every non-participating awardee becomes conspicuously absent.

**Single-operator view (Phase 1):**
- Programme summary: total units procured, distributed, by province
- Financial summary: total spend, cost per unit, spend by supplier
- Compliance summary: SABS pass rate, on-time delivery rate
- Exportable audit report (PDF + CSV) — on demand, no manual preparation

**Multi-operator view (Phase 2+, as more RT75-2025 awardees join):**
- Side-by-side performance across all operators on the platform
- National totals: units distributed across all participating programmes
- Operator response rates, SABS compliance, on-time delivery — comparable at a glance
- Any operator not on the platform simply doesn't appear — creating natural pressure to join

### 7.4 Donor Impact Dashboard (`/donor/[grantRef]`)
Protected by simple token (not full auth — just a read-only grant link):
- Units funded → delivered → POD confirmed → consumed (4-stage funnel)
- Facilities reached (count + map)
- Cost per unit, cost per beneficiary (estimated)
- SABS compliance rate for funded shipments
- Auto-generated impact report: PDF downloadable, refreshed monthly
- Province/District breakdown of their funded stock

---

## 8. Notifications

All notifications are automated — Batho Pele does not manually send messages.

| Trigger | Recipients | Channel | Content |
|---------|-----------|---------|---------|
| Supplier submits new declaration | Batho Pele | Email | Supplier name, product, quantity, price, expiry — review now |
| Declaration expiring in 48hrs (no PO placed) | Batho Pele | Email | Reminder to act before declaration expires |
| PO placed against declaration | Supplier | Email | PO reference, quantity confirmed, next steps (SABS sampling) |
| Shipment → IN_TRANSIT | All active Participants | WhatsApp + Email | Stock available, ordering window open, magic link, deadline |
| T-24hrs before window closes | Participants who haven't ordered | WhatsApp | Reminder + link |
| T-4hrs before window closes | Participants who haven't ordered | WhatsApp | Final reminder |
| Order confirmed by Batho Pele | Participant | WhatsApp | Order ref, qty confirmed, expected delivery |
| Delivery dispatched | Participant + Facility | WhatsApp | ETA, driver details, POD link |
| SABS failure | Batho Pele (internal) | Email | PO ref, batch number, action required |
| POD signed | Batho Pele + Participant | Email | Confirmation, timestamp, qty received |

WhatsApp via **Twilio** (existing SA-compliant provider). Email via **Resend** or **SendGrid**.

---

## 9. Reporting & Audit Trail

### Auto-generated reports
- **Monthly operational report** (NDoH): units procured, distributed, by province/district, by product
- **Quarterly donor impact report** (per grant): units funded, delivered, consumed, beneficiaries reached, cost per unit
- **Annual Treasury audit pack**: full transaction log, SABS certificates, digital PODs, all timestamped

### Exports (existing, enhanced)
- Orders CSV: extended with shipment ref, demand window, Participant name/type
- Consumption CSV: unchanged
- SABS log CSV: batch number, result, certificate number, date

---

## 10. Phased Delivery

### Sprint 1 — Demand Window (weeks 1–4)
Priority: unblock the EC pilot immediately.
- Participant model + seed EC province + district contacts
- DemandWindow + MagicToken tables
- Magic link order form (`/order/[token]`)
- WhatsApp + email notification on shipment (manual trigger by Batho Pele for now)
- T-24hr and T-4hr reminder automation
- Batho Pele: response rate view (who has ordered, who hasn't)
- Digital POD (`/pod/[token]`)

### Sprint 2 — Full Supply Chain Visibility (weeks 5–16)
- Supplier + SupplierDeclaration + PurchaseOrder + SabsBatch + Shipment tables and UI
- Supplier Portal: login, declare availability, track PO status
- Batho Pele: declarations pipeline view, one-click PO from declaration
- Auto-trigger demand window when Shipment → IN_TRANSIT
- SABS certificate upload + storage
- NDoH/Treasury dashboard
- Donor impact dashboard (basic: units funded, delivered, POD confirmed)
- Auto-generated monthly and quarterly reports

### Sprint 3 — Scale (weeks 17+)
- DonorGrant table: link grants to specific Programmes and POs for per-grant impact
- Second Programme onboarded (e.g. EC ARV distribution or PPE) — proves product-agnostic design
- Additional provinces onboarding to NHSCP
- Operator self-service: create a new Programme, add products, onboard suppliers and participants
- Province/District self-registration flow (magic onboarding link — no manual setup)
- Mobile-optimised consumption reporting (pre-filled forms, works offline)
- Multi-programme donor dashboard: donor sees impact across all programmes they fund in one view

---

## 11. Technical Notes

- **Magic tokens:** UUID v4, stored hashed in DB, one-use, hard-expire at `closesAt`
- **Public routes:** `/order/[token]` and `/pod/[token]` bypass Supabase auth middleware — token is the credential
- **Notifications:** Fire as background jobs (Next.js route handler with `waitUntil` or Supabase Edge Function)
- **File storage:** Supabase Storage for SABS certificates, POD photos — private bucket, signed URLs
- **Programme-first from Sprint 1:** Every record carries `programme_id` from day one. No retrofit needed. Adding a new programme is adding a row in the Programme table and seeding its products, suppliers and participants.
- **No new auth required for participants:** Province/District contacts and facility staff never create accounts. Magic links are their credential. Only Suppliers and Operators log in with passwords.
- **Operator scoping:** All Supabase RLS policies are scoped by `operator_id`. An Operator can only see and manage their own Programmes, Suppliers, Participants and data.

---

## 12. Out of Scope (this spec)

- Direct facility ordering (facilities order via Province/District in EC pilot)
- Payment processing
- Inventory management at facility level (consumption logging exists; stock level tracking is separate)
