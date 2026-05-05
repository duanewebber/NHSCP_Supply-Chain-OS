import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import PrintButton from '@/components/PrintButton'

const CURRENCY_SYMBOLS: Record<string, string> = { USD: '$', ZAR: 'R', EUR: '€', GBP: '£' }
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

function fmt(amount: number, currency: string) {
  const sym = CURRENCY_SYMBOLS[currency] ?? currency + ' '
  return sym + amount.toLocaleString('en-ZA', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
}

const ORDER_STATUS_STYLE: Record<string, { label: string; className: string }> = {
  SUBMITTED:  { label: 'Submitted',  className: 'bg-blue-50 text-blue-700' },
  APPROVED:   { label: 'Approved',   className: 'bg-purple-50 text-purple-700' },
  DISPATCHED: { label: 'Dispatched', className: 'bg-orange-50 text-orange-700' },
  DELIVERED:  { label: 'Delivered',  className: 'bg-green-50 text-green-700' },
  CANCELLED:  { label: 'Cancelled',  className: 'bg-red-50 text-red-600' },
}

export default async function FundDetailPage({ params }: { params: { id: string } }) {
  const fund = await prisma.fund.findUnique({
    where: { id: params.id },
    include: {
      orders: {
        include: {
          facility: { include: { district: true } },
          lines: true,
          deliveries: {
            include: {
              lines: { include: { product: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  })

  if (!fund) notFound()

  const STATUS_STYLE: Record<string, { label: string; className: string }> = {
    ACTIVE:    { label: 'Active',    className: 'bg-green-50 text-green-700' },
    SUSPENDED: { label: 'Suspended', className: 'bg-yellow-50 text-yellow-700' },
    CLOSED:    { label: 'Closed',    className: 'bg-gray-100 text-gray-500' },
  }
  const statusStyle = STATUS_STYLE[fund.status] ?? STATUS_STYLE['ACTIVE']

  // ── Aggregate pipeline totals ──────────────────────────────────────────────
  const totalUnitsOrdered    = fund.orders.reduce((s, o) => s + o.lines.reduce((ls, l) => ls + l.quantityRequested, 0), 0)
  const totalUnitsApproved   = fund.orders.reduce((s, o) => s + o.lines.reduce((ls, l) => ls + (l.quantityApproved ?? 0), 0), 0)
  const totalUnitsDispatched = fund.orders.reduce((s, o) => s + o.deliveries.reduce((ds, d) => ds + d.lines.reduce((ls, l) => ls + l.quantityDispatched, 0), 0), 0)
  const totalUnitsConfirmed  = fund.orders.reduce((s, o) => s + o.deliveries
    .filter((d) => d.status === 'DELIVERED')
    .reduce((ds, d) => ds + d.lines.reduce((ls, l) => ls + (l.quantityReceived ?? l.quantityDispatched), 0), 0), 0)

  // ── Grant period progress ─────────────────────────────────────────────────
  const now = new Date()
  let periodPct = 0
  let daysRemaining: number | null = null
  if (fund.startDate && fund.endDate) {
    const total = fund.endDate.getTime() - fund.startDate.getTime()
    const elapsed = Math.min(now.getTime() - fund.startDate.getTime(), total)
    periodPct = Math.max(0, Math.min(100, (elapsed / total) * 100))
    daysRemaining = Math.ceil((fund.endDate.getTime() - now.getTime()) / 86400000)
  }

  // ── Burn rate: units confirmed per calendar month ─────────────────────────
  const burnByMonth: Record<string, number> = {}
  for (const order of fund.orders) {
    for (const delivery of order.deliveries) {
      if (delivery.status !== 'DELIVERED' || !delivery.podSignedAt) continue
      const key = `${delivery.podSignedAt.getFullYear()}-${String(delivery.podSignedAt.getMonth() + 1).padStart(2, '0')}`
      const qty = delivery.lines.reduce((s, l) => s + (l.quantityReceived ?? l.quantityDispatched), 0)
      burnByMonth[key] = (burnByMonth[key] ?? 0) + qty
    }
  }
  const burnEntries = Object.entries(burnByMonth).sort(([a], [b]) => a.localeCompare(b))
  const avgMonthlyBurn = burnEntries.length > 0
    ? Math.round(burnEntries.reduce((s, [, v]) => s + v, 0) / burnEntries.length)
    : 0

  // ── Estimated beneficiaries (packs of 200 ÷ 12/year standard) ────────────
  // 1 pack of 200 ÷ 12 monthly uses = 16.7 persons covered for a year
  const estBeneficiaries = Math.round((totalUnitsConfirmed * 200) / 12)

  // ── District breakdown ────────────────────────────────────────────────────
  const districtMap = new Map<string, { name: string; facilities: Set<string>; unitsDispatched: number; unitsConfirmed: number }>()
  for (const order of fund.orders) {
    const distId = order.facility.district.id
    const distName = order.facility.district.name
    if (!districtMap.has(distId)) districtMap.set(distId, { name: distName, facilities: new Set(), unitsDispatched: 0, unitsConfirmed: 0 })
    const d = districtMap.get(distId)!
    d.facilities.add(order.facilityId)
    for (const delivery of order.deliveries) {
      d.unitsDispatched += delivery.lines.reduce((s, l) => s + l.quantityDispatched, 0)
      if (delivery.status === 'DELIVERED') {
        d.unitsConfirmed += delivery.lines.reduce((s, l) => s + (l.quantityReceived ?? l.quantityDispatched), 0)
      }
    }
  }
  const districts = [...districtMap.values()].sort((a, b) => b.unitsDispatched - a.unitsDispatched)

  // ── Facility breakdown ────────────────────────────────────────────────────
  const facilityMap = new Map<string, { name: string; code: string; district: string; units: number; confirmed: number }>()
  for (const order of fund.orders) {
    if (!facilityMap.has(order.facilityId)) {
      facilityMap.set(order.facilityId, {
        name: order.facility.name,
        code: order.facility.facilityCode,
        district: order.facility.district.name,
        units: 0,
        confirmed: 0,
      })
    }
    const f = facilityMap.get(order.facilityId)!
    for (const delivery of order.deliveries) {
      f.units += delivery.lines.reduce((s, l) => s + l.quantityDispatched, 0)
      if (delivery.status === 'DELIVERED') {
        f.confirmed += delivery.lines.reduce((s, l) => s + (l.quantityReceived ?? l.quantityDispatched), 0)
      }
    }
  }
  const facilities = [...facilityMap.values()].sort((a, b) => b.confirmed - a.confirmed)

  return (
    <div className="max-w-4xl mx-auto space-y-6 print:space-y-4">
      {/* Header */}
      <div className="flex items-start gap-3 print:hidden">
        <Link href="/funds" className="mt-1 text-gray-400 hover:text-gray-600 transition-colors">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-gray-900">{fund.donorName}</h1>
            <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusStyle.className}`}>
              {statusStyle.label}
            </span>
          </div>
          <p className="text-xs text-gray-400 font-mono mt-1">{fund.fundRef}</p>
        </div>
        <PrintButton />
      </div>

      {/* Print header (only visible when printing) */}
      <div className="hidden print:block mb-4">
        <h1 className="text-2xl font-bold">{fund.donorName} — Utilisation Report</h1>
        <p className="text-sm text-gray-500">{fund.fundRef} · Generated {now.toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
      </div>

      {/* Commitment + period */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 print:border-0 print:p-0">
        <div className="grid grid-cols-4 gap-6 text-sm mb-5">
          <div>
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Committed</p>
            <p className="text-2xl font-bold text-gray-900">{fmt(fund.amountCommitted, fund.currency)}</p>
            <p className="text-xs text-gray-400">{fund.currency}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Grant Period</p>
            {fund.startDate && fund.endDate ? (
              <>
                <p className="font-semibold text-gray-900">{fund.startDate.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                <p className="text-xs text-gray-400">to {fund.endDate.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              </>
            ) : <p className="text-gray-400">—</p>}
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Donor Ref</p>
            <p className="font-mono text-xs text-gray-900">{fund.grantRef ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Est. Beneficiaries</p>
            <p className="text-2xl font-bold text-blue-700">{estBeneficiaries > 0 ? estBeneficiaries.toLocaleString() : '—'}</p>
            <p className="text-xs text-gray-400">from confirmed deliveries</p>
          </div>
        </div>

        {/* Grant period progress bar */}
        {fund.startDate && fund.endDate && (
          <div>
            <div className="flex items-center justify-between text-xs text-gray-500 mb-1.5">
              <span>Grant period elapsed</span>
              <span className="font-semibold">
                {Math.round(periodPct)}%
                {daysRemaining !== null && daysRemaining > 0 && ` · ${daysRemaining} days remaining`}
                {daysRemaining !== null && daysRemaining <= 0 && ' · Expired'}
              </span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${periodPct > 80 ? 'bg-red-400' : periodPct > 60 ? 'bg-amber-400' : 'bg-green-500'}`}
                style={{ width: `${periodPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Pipeline KPIs */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
          <p className="text-2xl font-bold text-gray-900">{fund.orders.length}</p>
          <p className="text-xs text-gray-500 mt-1">Orders</p>
        </div>
        <div className="bg-blue-50 rounded-xl border border-blue-100 p-4 text-center">
          <p className="text-2xl font-bold text-blue-700">{totalUnitsOrdered.toLocaleString()}</p>
          <p className="text-xs text-gray-500 mt-1">Units Ordered</p>
        </div>
        <div className="bg-orange-50 rounded-xl border border-orange-100 p-4 text-center">
          <p className="text-2xl font-bold text-orange-700">{totalUnitsDispatched.toLocaleString()}</p>
          <p className="text-xs text-gray-500 mt-1">Units Dispatched</p>
        </div>
        <div className="bg-green-50 rounded-xl border border-green-100 p-4 text-center">
          <p className="text-2xl font-bold text-green-700">{totalUnitsConfirmed.toLocaleString()}</p>
          <p className="text-xs text-gray-500 mt-1">Confirmed at Facility</p>
        </div>
      </div>

      {/* Burn rate */}
      {burnEntries.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-900">Monthly Delivery Burn Rate</h2>
            <span className="text-xs text-gray-500">
              Avg <span className="font-semibold text-gray-900">{avgMonthlyBurn.toLocaleString()}</span> units/month
            </span>
          </div>
          <div className="flex items-end gap-2 h-28">
            {burnEntries.map(([month, qty]) => {
              const pct = avgMonthlyBurn > 0 ? Math.round((qty / avgMonthlyBurn) * 60) : 60
              const [y, m] = month.split('-')
              return (
                <div key={month} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs text-gray-600 font-semibold">{qty.toLocaleString()}</span>
                  <div className="w-full bg-green-500 rounded-t" style={{ height: `${Math.min(pct, 80)}px` }} />
                  <span className="text-xs text-gray-400">{MONTHS[parseInt(m) - 1]} {y.slice(2)}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* District breakdown */}
      {districts.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Distribution by District</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">District</th>
                <th className="text-center px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Facilities Reached</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Dispatched</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Confirmed</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Confirmation Rate</th>
              </tr>
            </thead>
            <tbody>
              {districts.map((d) => {
                const rate = d.unitsDispatched > 0 ? Math.round((d.unitsConfirmed / d.unitsDispatched) * 100) : 0
                return (
                  <tr key={d.name} className="border-b border-gray-50">
                    <td className="px-5 py-3 font-medium text-gray-900">{d.name}</td>
                    <td className="px-5 py-3 text-center text-gray-600">{d.facilities.size}</td>
                    <td className="px-5 py-3 text-right text-gray-700">{d.unitsDispatched.toLocaleString()}</td>
                    <td className="px-5 py-3 text-right font-semibold text-green-700">{d.unitsConfirmed.toLocaleString()}</td>
                    <td className="px-5 py-3 text-right">
                      <span className={`text-xs font-semibold ${rate === 100 ? 'text-green-700' : rate > 0 ? 'text-amber-600' : 'text-gray-400'}`}>
                        {rate > 0 ? `${rate}%` : '—'}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Facility breakdown */}
      {facilities.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Facility-Level Reach</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Facility</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">District</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Dispatched</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Confirmed</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Est. Beneficiaries</th>
              </tr>
            </thead>
            <tbody>
              {facilities.map((f) => {
                const benef = Math.round((f.confirmed * 200) / 12)
                return (
                  <tr key={f.code} className="border-b border-gray-50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-gray-900">{f.name}</p>
                      <p className="text-xs text-gray-400 font-mono">{f.code}</p>
                    </td>
                    <td className="px-5 py-3 text-gray-500 text-xs">{f.district}</td>
                    <td className="px-5 py-3 text-right text-gray-700">{f.units.toLocaleString()}</td>
                    <td className="px-5 py-3 text-right font-semibold text-green-700">{f.confirmed.toLocaleString()}</td>
                    <td className="px-5 py-3 text-right text-blue-700 font-semibold">{benef > 0 ? benef.toLocaleString() : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Orders table */}
      {fund.orders.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Tagged Orders</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Facility</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">District</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Units</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Submitted</th>
                <th className="px-5 py-3 print:hidden" />
              </tr>
            </thead>
            <tbody>
              {fund.orders.map((order) => {
                const style = ORDER_STATUS_STYLE[order.status] ?? { label: order.status, className: 'bg-gray-100 text-gray-600' }
                const units = order.lines.reduce((s, l) => s + l.quantityRequested, 0)
                return (
                  <tr key={order.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3 font-medium text-gray-900">{order.facility.name}</td>
                    <td className="px-5 py-3 text-gray-500 text-xs">{order.facility.district.name}</td>
                    <td className="px-5 py-3 text-right text-gray-700">{units.toLocaleString()}</td>
                    <td className="px-5 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${style.className}`}>
                        {style.label}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-gray-400 text-xs">
                      {order.submittedAt?.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) ?? '—'}
                    </td>
                    <td className="px-5 py-3 text-right print:hidden">
                      <Link href={`/orders/${order.id}`} className="text-xs text-brand-600 hover:underline font-medium">View →</Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {fund.orders.length === 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
          <p className="text-sm text-gray-500">No orders tagged to this fund yet.</p>
          <Link href="/orders/new" className="mt-3 inline-block text-sm text-brand-600 hover:underline">Create order →</Link>
        </div>
      )}
    </div>
  )
}
