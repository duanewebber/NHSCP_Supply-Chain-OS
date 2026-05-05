import { prisma } from '@/lib/prisma'
import { StockPipelineStatus } from '@prisma/client'
import { Decimal } from '@prisma/client/runtime/library'

// ─── Data fetching ────────────────────────────────────────────────────────────

async function getTreasuryData() {
  const [
    totalSuppliers,
    saLocalSuppliers,
    declaringSuppliers,
    pipelineSummary,
    supplierCompliance,
    productPipeline,
  ] = await Promise.all([
    prisma.supplier.count({ where: { active: true } }),
    prisma.supplier.count({ where: { active: true, saLocalManufacturer: true } }),

    // Suppliers with at least one active declaration
    prisma.supplier.count({
      where: {
        active: true,
        stockDeclarations: { some: {} },
      },
    }),

    // Total units per pipeline stage
    prisma.supplierStockDeclaration.groupBy({
      by: ['pipelineStatus'],
      _sum: { quantityUnits: true },
    }),

    // Per-supplier: declaration count + total units declared
    prisma.supplier.findMany({
      where: { active: true },
      select: {
        supplierCode: true,
        name: true,
        saLocalManufacturer: true,
        stockDeclarations: {
          select: { pipelineStatus: true, quantityUnits: true },
        },
      },
      orderBy: { supplierCode: 'asc' },
    }),

    // Units per product (SKU) across all stages
    prisma.supplierStockDeclaration.groupBy({
      by: ['productId'],
      _sum: { quantityUnits: true },
    }),
  ])

  return {
    totalSuppliers,
    saLocalSuppliers,
    declaringSuppliers,
    pipelineSummary,
    supplierCompliance,
    productPipeline,
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const STAGE_LABELS: Record<StockPipelineStatus, string> = {
  SABS_QUEUE:          'SABS Testing',
  SABS_PASSED_TRANSIT: 'Passed SABS — In Transit',
  IN_WAREHOUSE:        'In Warehouse',
  ALLOCATED:           'Allocated to Orders',
  DISPATCHED:          'Dispatched to Facilities',
}

const STAGE_COLORS: Record<StockPipelineStatus, string> = {
  SABS_QUEUE:          'bg-amber-100 text-amber-800 border-amber-200',
  SABS_PASSED_TRANSIT: 'bg-blue-100 text-blue-800 border-blue-200',
  IN_WAREHOUSE:        'bg-brand-100 text-brand-800 border-brand-200',
  ALLOCATED:           'bg-purple-100 text-purple-800 border-purple-200',
  DISPATCHED:          'bg-emerald-100 text-emerald-800 border-emerald-200',
}

const STAGE_ORDER: StockPipelineStatus[] = [
  'SABS_QUEUE', 'SABS_PASSED_TRANSIT', 'IN_WAREHOUSE', 'ALLOCATED', 'DISPATCHED',
]

function formatUnits(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}K`
  return n.toString()
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function TreasuryDashboardPage() {
  const data = await getTreasuryData()

  const stageMap = Object.fromEntries(
    data.pipelineSummary.map(s => [s.pipelineStatus, s._sum.quantityUnits ?? 0])
  ) as Record<StockPipelineStatus, number>

  const totalUnits = Object.values(stageMap).reduce((a, b) => a + b, 0)
  const availableUnits = (stageMap.IN_WAREHOUSE ?? 0) + (stageMap.ALLOCATED ?? 0)
  const inTransitUnits = (stageMap.SABS_QUEUE ?? 0) + (stageMap.SABS_PASSED_TRANSIT ?? 0)

  const declaringCount = data.declaringSuppliers
  const nonDeclaringCount = data.totalSuppliers - declaringCount
  const compliancePct = data.totalSuppliers > 0
    ? Math.round((declaringCount / data.totalSuppliers) * 100)
    : 0

  // Local content compliance
  const localUnits = data.supplierCompliance
    .filter(s => s.saLocalManufacturer)
    .flatMap(s => s.stockDeclarations)
    .reduce((sum, d) => sum + d.quantityUnits, 0)
  const localContentPct = totalUnits > 0 ? Math.round((localUnits / totalUnits) * 100) : 0

  const now = new Date()

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <span className="text-[10px] font-bold tracking-widest text-brand-600 uppercase bg-brand-50 border border-brand-200 px-2 py-0.5 rounded">
              National Treasury — Oversight Dashboard
            </span>
            <span className="text-[10px] text-gray-400">Read-only · Live data</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">RT75-2025 Pipeline Visibility</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Supply & Delivery of Male/Female Condoms and Lubricants — 1 Nov 2025 to 31 Oct 2030
          </p>
        </div>
        <div className="text-right text-xs text-gray-400">
          <div className="flex items-center gap-1.5 justify-end">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse inline-block" />
            Live
          </div>
          <div className="mt-0.5">
            {now.toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' })}
            {' · '}
            {now.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Units in Pipeline"
          value={totalUnits > 0 ? formatUnits(totalUnits) : '—'}
          sub={totalUnits > 0 ? 'across all stages' : 'No declarations yet'}
          accent="brand"
        />
        <KpiCard
          label="Available / Allocated"
          value={availableUnits > 0 ? formatUnits(availableUnits) : '—'}
          sub="Warehouse + orders"
          accent="emerald"
        />
        <KpiCard
          label="In Transit / Testing"
          value={inTransitUnits > 0 ? formatUnits(inTransitUnits) : '—'}
          sub="SABS + sea freight"
          accent="blue"
        />
        <KpiCard
          label="Supplier Declarations"
          value={`${declaringCount}/${data.totalSuppliers}`}
          sub={`${compliancePct}% platform compliance`}
          accent={compliancePct >= 80 ? 'emerald' : compliancePct >= 50 ? 'amber' : 'red'}
        />
      </div>

      {/* Pipeline funnel */}
      <div className="bg-white rounded-2xl border border-surface-border p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-semibold text-gray-900">Stock Pipeline by Stage</h2>
            <p className="text-xs text-gray-500 mt-0.5">RT75 §5.3 — All batches tracked from manufacturer to facility</p>
          </div>
          {totalUnits === 0 && (
            <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
              Awaiting supplier declarations
            </span>
          )}
        </div>

        {totalUnits === 0 ? (
          <PipelineEmptyState />
        ) : (
          <div className="space-y-3">
            {STAGE_ORDER.map(stage => {
              const units = stageMap[stage] ?? 0
              const pct = totalUnits > 0 ? (units / totalUnits) * 100 : 0
              return (
                <div key={stage} className="flex items-center gap-4">
                  <div className="w-48 flex-shrink-0">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded border ${STAGE_COLORS[stage]}`}>
                      {STAGE_LABELS[stage]}
                    </span>
                  </div>
                  <div className="flex-1 bg-gray-100 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="h-full bg-brand-500 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="w-20 text-right text-sm font-mono text-gray-700">
                    {units > 0 ? formatUnits(units) : <span className="text-gray-300">—</span>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Local content + supplier compliance side by side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* §4 Local Content Compliance */}
        <div className="bg-white rounded-2xl border border-surface-border p-6">
          <h2 className="font-semibold text-gray-900 mb-1">§4 Local Content Compliance</h2>
          <p className="text-xs text-gray-500 mb-5">
            ≥50% of male/youth condom quantities must come from SA manufacturers (Promed &amp; IHPS)
          </p>
          <div className="flex items-end gap-4 mb-4">
            <span className="text-4xl font-bold text-gray-900">{localContentPct}%</span>
            <span className={`text-sm font-medium pb-1 ${
              localContentPct >= 50 ? 'text-emerald-600' :
              totalUnits === 0 ? 'text-gray-400' : 'text-red-600'
            }`}>
              {totalUnits === 0 ? 'No data' : localContentPct >= 50 ? '✓ Compliant' : '✗ Below threshold'}
            </span>
          </div>
          <div className="bg-gray-100 rounded-full h-3 overflow-hidden mb-2">
            <div
              className={`h-full rounded-full transition-all ${localContentPct >= 50 ? 'bg-emerald-500' : 'bg-red-400'}`}
              style={{ width: `${Math.min(localContentPct, 100)}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-gray-400 mt-1">
            <span>0%</span>
            <span className="text-amber-500 font-medium">50% required threshold</span>
            <span>100%</span>
          </div>
          <div className="mt-4 pt-4 border-t border-surface-border flex justify-between text-xs text-gray-500">
            <span>{data.saLocalSuppliers} SA manufacturers on contract</span>
            <span className="font-medium text-brand-600">{formatUnits(localUnits)} local units</span>
          </div>
        </div>

        {/* Supplier Declaration Status */}
        <div className="bg-white rounded-2xl border border-surface-border p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-semibold text-gray-900">Supplier Declaration Status</h2>
              <p className="text-xs text-gray-500 mt-0.5">RT75 §5.1 — All 25 suppliers must maintain live stock data</p>
            </div>
            <span className={`text-xs font-bold px-2 py-1 rounded-full ${
              compliancePct >= 80 ? 'bg-emerald-100 text-emerald-700' :
              compliancePct >= 50 ? 'bg-amber-100 text-amber-700' :
              'bg-red-100 text-red-700'
            }`}>
              {compliancePct}%
            </span>
          </div>
          <div className="flex gap-3 mb-4">
            <div className="flex-1 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-center">
              <div className="text-2xl font-bold text-emerald-700">{declaringCount}</div>
              <div className="text-xs text-emerald-600 mt-0.5">Declaring</div>
            </div>
            <div className="flex-1 rounded-xl bg-red-50 border border-red-200 p-3 text-center">
              <div className="text-2xl font-bold text-red-700">{nonDeclaringCount}</div>
              <div className="text-xs text-red-600 mt-0.5">Not declared</div>
            </div>
            <div className="flex-1 rounded-xl bg-brand-50 border border-brand-200 p-3 text-center">
              <div className="text-2xl font-bold text-brand-700">{data.totalSuppliers}</div>
              <div className="text-xs text-brand-600 mt-0.5">Total awarded</div>
            </div>
          </div>
          {nonDeclaringCount > 0 && (
            <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              <strong>{nonDeclaringCount} supplier{nonDeclaringCount > 1 ? 's' : ''}</strong> have not yet declared stock.
              Per §5.5, suppliers who fail to update may be excluded from orders.
            </div>
          )}
          {nonDeclaringCount === 0 && declaringCount > 0 && (
            <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              All suppliers are declaring. Full pipeline visibility active.
            </div>
          )}
          {declaringCount === 0 && (
            <div className="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
              Platform is live. Supplier onboarding required to activate stock declarations.
            </div>
          )}
        </div>
      </div>

      {/* Supplier compliance table */}
      <div className="bg-white rounded-2xl border border-surface-border overflow-hidden">
        <div className="px-6 py-4 border-b border-surface-border flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">All 25 RT75-2025 Suppliers</h2>
            <p className="text-xs text-gray-500 mt-0.5">Live declaration status per awarded bidder</p>
          </div>
          <span className="text-xs text-gray-400">Quantities in units</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-surface-border">
                <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Supplier</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Code</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Local MFR</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Declared Units</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Batches</th>
                <th className="text-center px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.supplierCompliance.map((supplier) => {
                const totalDeclared = supplier.stockDeclarations.reduce((s, d) => s + d.quantityUnits, 0)
                const batchCount = supplier.stockDeclarations.length
                const hasDeclared = batchCount > 0

                return (
                  <tr key={supplier.supplierCode} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-3.5 font-medium text-gray-900">
                      <div className="flex items-center gap-2">
                        {supplier.name}
                        {supplier.supplierCode === 'RT75-024' && (
                          <span className="text-[10px] bg-brand-100 text-brand-700 px-1.5 py-0.5 rounded font-semibold">Operator</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-gray-500 font-mono text-xs">{supplier.supplierCode}</td>
                    <td className="px-4 py-3.5 text-center">
                      {supplier.saLocalManufacturer ? (
                        <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-medium">SA</span>
                      ) : (
                        <span className="text-xs text-gray-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-gray-700">
                      {hasDeclared ? formatUnits(totalDeclared) : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-right text-gray-500">
                      {hasDeclared ? batchCount : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-6 py-3.5 text-center">
                      {hasDeclared ? (
                        <span className="text-xs bg-emerald-100 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">Active</span>
                      ) : (
                        <span className="text-xs bg-gray-100 text-gray-500 border border-gray-200 px-2 py-0.5 rounded-full">Pending</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="px-6 py-3 bg-gray-50 border-t border-surface-border text-xs text-gray-400">
          Per RT75-2025 §5.5: suppliers who fail to maintain current stock data may be excluded from order allocations
        </div>
      </div>

    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

type Accent = 'brand' | 'emerald' | 'blue' | 'amber' | 'red'

const ACCENT_STYLES: Record<Accent, { border: string; label: string; value: string }> = {
  brand:   { border: 'border-brand-200',   label: 'text-brand-600',   value: 'text-gray-900' },
  emerald: { border: 'border-emerald-200', label: 'text-emerald-600', value: 'text-gray-900' },
  blue:    { border: 'border-blue-200',    label: 'text-blue-600',    value: 'text-gray-900' },
  amber:   { border: 'border-amber-200',   label: 'text-amber-600',   value: 'text-gray-900' },
  red:     { border: 'border-red-200',     label: 'text-red-600',     value: 'text-gray-900' },
}

function KpiCard({ label, value, sub, accent = 'brand' }: {
  label: string; value: string; sub: string; accent?: Accent
}) {
  const s = ACCENT_STYLES[accent]
  return (
    <div className={`bg-white rounded-2xl border ${s.border} p-5`}>
      <p className={`text-xs font-semibold uppercase tracking-wide ${s.label}`}>{label}</p>
      <p className={`text-3xl font-bold mt-2 mb-1 ${s.value}`}>{value}</p>
      <p className="text-xs text-gray-400">{sub}</p>
    </div>
  )
}

function PipelineEmptyState() {
  return (
    <div className="py-10 text-center">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gray-100 mb-3">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-8 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
        </svg>
      </div>
      <p className="text-sm font-medium text-gray-700">No stock declared yet</p>
      <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
        The pipeline will populate as suppliers log in and declare their stock positions —
        warehouse on-hand, SABS testing, and sea transit.
      </p>
      <div className="mt-4 flex items-center justify-center gap-6 text-xs text-gray-400">
        {(['SABS_QUEUE','SABS_PASSED_TRANSIT','IN_WAREHOUSE','ALLOCATED','DISPATCHED'] as StockPipelineStatus[]).map(s => (
          <span key={s} className={`px-2 py-0.5 rounded border ${STAGE_COLORS[s]}`}>
            {STAGE_LABELS[s]}
          </span>
        ))}
      </div>
    </div>
  )
}
