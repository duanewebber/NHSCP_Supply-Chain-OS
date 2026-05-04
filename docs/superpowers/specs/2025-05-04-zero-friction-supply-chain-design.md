# NHSCP Zero-Friction Supply Chain Platform — Design Spec
**Date:** 2025-05-04  
**Pilot:** Eastern Cape · Provincial + District procurement  
**Stack:** Next.js · Prisma · Supabase (existing)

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

## 2. The Commercial Engine

The platform's ultimate purpose is to **make donor funding flow through NHSCP** by providing what no other distributor can: measurable, real-time, verifiable proof of impact.

Donors (PEPFAR, Gates, USAID, etc.) currently face:
- No last-mile delivery proof
- Backwards-looking quarterly reports
- No quality assurance visibility
- Inability to attribute impact to their specific funding

NHSCP's platform gives them:
- Digital POD from every facility, timestamped
- Live donor dashboard: units funded → delivered → consumed → beneficiaries reached
- Cost per unit and cost per beneficiary, calculated automatically
- SABS compliance certificate linked to every funded shipment

**The flywheel:** More donors → more provinces onboarded → more impact data → more proof → more donors. The data moat compounds with every delivery.

---

## 3. The Actual Supply Chain (EC Pilot)

```
Batho Pele places PO with supplier (e.g. Cupid, India)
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

---

## 4. Data Model — New Tables

The following tables are added to the existing Prisma schema. Existing tables (Product, HealthFacility, District, Order, OrderLine, Delivery, StockLevel, ConsumptionLog) remain unchanged.

### Supplier
```
id, name, country, contactName, contactEmail, contactPhone, active, createdAt
```
25 awarded suppliers under RT75-2025. Country field supports both local and international (India, etc.).

### PurchaseOrder
```
id, poRef, supplierId, productId, quantityOrdered, unitPrice, currency,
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
id, shipmentId, opensAt, closesAt,
notifyLevel (PROVINCE | DISTRICT | BOTH),
status (OPEN | CLOSED | CANCELLED),
totalQuantityAvailable, notes, createdAt
```
One DemandWindow per Shipment. `notifyLevel` set by Batho Pele — controls which Participant tier receives magic links.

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
Currently empty — to be built:
- Programme summary: total units procured, distributed, by province
- Financial summary: total spend, cost per unit, spend by supplier
- Compliance summary: SABS pass rate, on-time delivery rate
- Exportable audit report (PDF + CSV) — on demand, no manual preparation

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
- Supplier + PurchaseOrder + SabsBatch + Shipment tables and UI
- Auto-trigger demand window when Shipment → IN_TRANSIT
- SABS certificate upload + storage
- NDoH/Treasury dashboard
- Donor impact dashboard (basic: units funded, delivered, POD confirmed)
- Auto-generated monthly and quarterly reports

### Sprint 3 — Scale (weeks 17+)
- DonorGrant table: link grants to POs for per-grant impact
- Multi-programme support (programme_id on all records)
- Additional provinces onboarding
- Province/District self-registration flow (magic onboarding link)
- Mobile-optimised consumption reporting (pre-filled forms)

---

## 11. Technical Notes

- **Magic tokens:** UUID v4, stored hashed in DB, one-use, hard-expire at `closesAt`
- **Public routes:** `/order/[token]` and `/pod/[token]` bypass Supabase auth middleware — token is the credential
- **Notifications:** Fire as background jobs (Next.js route handler with `waitUntil` or Supabase Edge Function)
- **File storage:** Supabase Storage for SABS certificates, POD photos — private bucket, signed URLs
- **Multi-tenancy prep:** Add `programme_id` field to PO, Shipment, DemandWindow from Sprint 1 — defaults to NHSCP, extensible later
- **No new auth required:** Province/District participants never create accounts. Magic links are the credential.

---

## 12. Out of Scope (this spec)

- Supplier portal (suppliers submitting their own availability) — current flow has Batho Pele placing POs proactively
- Direct facility ordering (facilities order via Province/District in EC pilot)
- Payment processing
- Inventory management at facility level (consumption logging exists; stock level tracking is separate)
