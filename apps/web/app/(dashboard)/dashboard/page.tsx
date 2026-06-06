import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase/server'
import { getProgrammeContext } from '@/lib/programme'
import { StockoutAlertsPanel } from './StockoutAlertsPanel'

export default async function DashboardPage() {
  const supabase = createClient()
  await supabase.auth.getUser()

  const ctx = await getProgrammeContext()
  const now = new Date()

  const [
    totalFacilities,
    totalStock,
    orderCounts,
    deliveryCounts,
    recentOrders,
    stockAlerts,
    activeFunds,
    stockByProduct,
    products,
    recentConsumptionLogs,
    facilityStockLevels,
    openDemandWindowCount,
    openDemandWindows,
    openStockoutAlerts,
    bbbeeCompliantCount,
    csdRegisteredCount,
    auditEventsToday,
  ] = await Promise.all([
    prisma.healthFacility.count({ where: { active: true, onboarded: true } }),
    prisma.stockLevel.aggregate({
      where: { warehouseId: { not: null } },
      _sum: { quantityOnHand: true, quantityAllocated: true },
    }),
    prisma.order.groupBy({ by: ['status'], where: { programmeId: ctx.programmeId }, _count: { id: true } }),
    prisma.delivery.groupBy({ by: ['status'], where: { programmeId: ctx.programmeId }, _count: { id: true } }),
    prisma.order.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      where: { programmeId: ctx.programmeId },
      include: { facility: { include: { district: true } }, lines: true },
    }),
    prisma.stockLevel.findMany({
      where: { warehouseId: { not: null }, expiryDate: { lte: new Date(now.getTime() + 90 * 86400000) } },
      include: { product: true },
      orderBy: { expiryDate: 'asc' },
      take: 5,
    }),
    prisma.fund.findMany({ where: { status: 'ACTIVE', programmeId: ctx.programmeId }, select: { id: true, donorName: true, amountCommitted: true, currency: true, endDate: true } }),
    prisma.stockLevel.groupBy({
      by: ['productId'],
      where: { warehouseId: { not: null } },
      _sum: { quantityOnHand: true, quantityAllocated: true },
    }),
    prisma.product.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.consumptionLog.findMany({
      orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }, { createdAt: 'desc' }],
      take: 300,
      select: { facilityId: true, productId: true, quantityConsumed: true },
    }),
    prisma.stockLevel.findMany({
      where: { facilityId: { not: null } },
      select: { facilityId: true, productId: true, quantityOnHand: true, quantityAllocated: true },
    }),
    prisma.demandWindow.count({ where: { status: 'OPEN', programmeId: ctx.programmeId } }),
    prisma.demandWindow.findMany({
      where: { status: 'OPEN', programmeId: ctx.programmeId },
      include: {
        magicTokens: {
          select: {
            used: true,
          },
        },
      },
    }),
    prisma.stockoutAlert.findMany({
      where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
      include: {
        participant: { select: { name: true } },
        product: { select: { name: true } },
        facility: { select: { name: true } },
      },
      orderBy: [{ createdAt: 'desc' }],
    }),
    prisma.supplier.count({
      where: { active: true, bbbeeLevel: { in: ['LEVEL_1', 'LEVEL_2', 'LEVEL_3', 'LEVEL_4', 'EME', 'QSE'] } },
    }),
    prisma.supplier.count({
      where: { active: true, csdNumber: { not: null } },
    }),
    prisma.auditLog.count({
      where: { createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
    }),
  ])

  const totalOnHand = totalStock._sum.quantityOnHand ?? 0
  const totalAllocated = totalStock._sum.quantityAllocated ?? 0
  const totalAvailable = totalOnHand - totalAllocated

  const ordersByStatus = Object.fromEntries(orderCounts.map((r) => [r.status, r._count.id]))
  const deliveriesByStatus = Object.fromEntries(deliveryCounts.map((r) => [r.status, r._count.id]))

  const totalOrders = orderCounts.reduce((s, r) => s + r._count.id, 0)
  const pendingApproval = (ordersByStatus['SUBMITTED'] ?? 0) + (ordersByStatus['UNDER_REVIEW'] ?? 0)
  const inTransit = (deliveriesByStatus['DISPATCHED'] ?? 0) + (deliveriesByStatus['IN_TRANSIT'] ?? 0)
  const unconfirmedDeliveries = inTransit + (deliveriesByStatus['ARRIVED'] ?? 0)

  // Compute low-coverage alerts
  const facilityStockMap = new Map<string, number>()
  for (const sl of facilityStockLevels) {
    if (!sl.facilityId) continue
    const key = `${sl.facilityId}__${sl.productId}`
    facilityStockMap.set(key, (facilityStockMap.get(key) ?? 0) + Math.max(0, sl.quantityOnHand - sl.quantityAllocated))
  }
  const logsByKey = new Map<string, number[]>()
  for (const log of recentConsumptionLogs) {
    const key = `${log.facilityId}__${log.productId}`
    if (!logsByKey.has(key)) logsByKey.set(key, [])
    logsByKey.get(key)!.push(log.quantityConsumed)
  }
  let lowCoverageCount = 0
  for (const [key, qtys] of logsByKey) {
    const avg = qtys.slice(0, 3).reduce((s, q) => s + q, 0) / Math.min(qtys.length, 3)
    if (avg === 0) continue
    const stock = facilityStockMap.get(key) ?? 0
    if (stock / avg < 2) lowCoverageCount++
  }

  const stockByProductId = Object.fromEntries(
    stockByProduct.map((s) => [s.productId, { onHand: s._sum.quantityOnHand ?? 0, allocated: s._sum.quantityAllocated ?? 0 }])
  )
  const stockProductRows = products
    .map((p) => ({ name: p.name, ...(stockByProductId[p.id] ?? { onHand: 0, allocated: 0 }) }))
    .filter((p) => p.onHand > 0)

  // Demand window KPIs
  const dwTotalParticipants = openDemandWindows.reduce((s, dw) => s + dw.magicTokens.length, 0)
  const dwTotalOrdered = openDemandWindows.reduce((s, dw) => s + dw.magicTokens.filter(t => t.used).length, 0)
  const dwResponseRate = dwTotalParticipants > 0 ? Math.round((dwTotalOrdered / dwTotalParticipants) * 100) : 0

  const URGENCY_ORDER: Record<string, number> = { CRITICAL: 0, URGENT: 1, NORMAL: 2 }
  const sortedStockoutAlerts = [...openStockoutAlerts].sort((a, b) => {
    const urgencyDiff = (URGENCY_ORDER[a.urgency] ?? 2) - (URGENCY_ORDER[b.urgency] ?? 2)
    if (urgencyDiff !== 0) return urgencyDiff
    // Secondary: newest first
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })

  const STATUS_STYLES: Record<string, { label: string; color: string; bg: string }> = {
    DRAFT:               { label: 'Draft',      color: '#94a3b8', bg: '#f1f5f9' },
    SUBMITTED:           { label: 'Submitted',  color: '#3b82f6', bg: '#eff6ff' },
    UNDER_REVIEW:        { label: 'Review',     color: '#f59e0b', bg: '#fffbeb' },
    APPROVED:            { label: 'Approved',   color: '#8b5cf6', bg: '#f5f3ff' },
    ALLOCATED:           { label: 'Allocated',  color: '#06b6d4', bg: '#ecfeff' },
    DISPATCHED:          { label: 'Dispatched', color: '#f97316', bg: '#fff7ed' },
    PARTIALLY_DELIVERED: { label: 'Partial',    color: '#f59e0b', bg: '#fffbeb' },
    DELIVERED:           { label: 'Delivered',  color: '#22c55e', bg: '#f0fdf4' },
    CANCELLED:           { label: 'Cancelled',  color: '#ef4444', bg: '#fef2f2' },
  }

  const ORDER_PIPELINE = [
    { key: 'SUBMITTED',    label: 'Submitted',    color: '#3b82f6' },
    { key: 'UNDER_REVIEW', label: 'Under Review', color: '#f59e0b' },
    { key: 'APPROVED',     label: 'Approved',     color: '#8b5cf6' },
    { key: 'ALLOCATED',    label: 'Allocated',    color: '#06b6d4' },
    { key: 'DISPATCHED',   label: 'Dispatched',   color: '#f97316' },
    { key: 'DELIVERED',    label: 'Delivered',    color: '#22c55e' },
  ]

  // Alert items for the strip
  const alerts: { label: string; href: string; severity: 'critical' | 'warning' | 'info' }[] = []
  if (pendingApproval > 0)
    alerts.push({ label: `${pendingApproval} order${pendingApproval > 1 ? 's' : ''} awaiting approval`, href: '/orders', severity: 'warning' })
  if (lowCoverageCount > 0)
    alerts.push({ label: `${lowCoverageCount} facility/product at low stock coverage (<2 months)`, href: '/consumption', severity: lowCoverageCount > 3 ? 'critical' : 'warning' })
  if (stockAlerts.length > 0)
    alerts.push({ label: `${stockAlerts.length} batch${stockAlerts.length > 1 ? 'es' : ''} expiring within 90 days`, href: '/inventory', severity: 'warning' })
  if (unconfirmedDeliveries > 0)
    alerts.push({ label: `${unconfirmedDeliveries} delivery${unconfirmedDeliveries > 1 ? 'ies' : ''} awaiting POD confirmation`, href: '/deliveries', severity: 'info' })

  return (
    <div className="space-y-4">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Control Tower</h1>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
            {ctx.programmeName} · {now.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <Link href="/orders/new" className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold text-white transition-colors" style={{ background: '#1e6e25' }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          New Order
        </Link>
      </div>

      {/* Alert strip */}
      {alerts.length > 0 && (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid #fde68a', background: '#fffbeb' }}>
          <div className="px-4 py-2.5 flex items-center gap-2" style={{ borderBottom: alerts.length > 1 ? '1px solid #fde68a' : 'none' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
            <span className="text-xs font-bold" style={{ color: '#92400e' }}>
              {alerts.length} active alert{alerts.length > 1 ? 's' : ''} require attention
            </span>
          </div>
          <div className="flex flex-wrap gap-x-0">
            {alerts.map((alert, i) => (
              <Link
                key={i}
                href={alert.href}
                className="flex items-center gap-2 px-4 py-2 hover:bg-amber-100 transition-colors"
                style={{
                  borderBottom: i < alerts.length - 1 ? '1px solid #fde68a' : 'none',
                  width: '100%',
                }}
              >
                <div
                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{ background: alert.severity === 'critical' ? '#ef4444' : alert.severity === 'warning' ? '#f59e0b' : '#3b82f6' }}
                />
                <span className="text-xs" style={{ color: '#92400e' }}>{alert.label}</span>
                <span className="text-xs ml-auto" style={{ color: '#b45309' }}>→</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Stockout Alerts */}
      <StockoutAlertsPanel alerts={sortedStockoutAlerts.slice(0, 5)} />

      {/* Compact KPI strip */}
      <div className="grid grid-cols-5 gap-3">
        <CompactKpi label="Facilities" value={totalFacilities.toString()} sub="Gauteng · active" accent="#22c55e" />
        <CompactKpi label="Units Available" value={totalAvailable.toLocaleString()} sub={`${totalOnHand.toLocaleString()} on hand`} accent="#3b82f6" />
        <CompactKpi label="Allocated" value={totalAllocated.toLocaleString()} sub="reserved for orders" accent="#8b5cf6" />
        <CompactKpi label="Total Orders" value={totalOrders.toString()} sub={pendingApproval > 0 ? `${pendingApproval} need approval` : 'All processed'} accent={pendingApproval > 0 ? '#f59e0b' : '#22c55e'} urgent={pendingApproval > 0} />
        <CompactKpi label="In Transit" value={inTransit.toString()} sub={`${deliveriesByStatus['DELIVERED'] ?? 0} delivered`} accent="#f97316" />
      </div>

      {/* Compliance strip */}
      <div className="grid grid-cols-3 gap-3">
        <Link href="/compliance">
          <CompactKpi
            label="B-BBEE Compliant"
            value={`${bbbeeCompliantCount} / 25`}
            sub="Level ≤4, EME or QSE"
            accent="#16a34a"
          />
        </Link>
        <Link href="/compliance">
          <CompactKpi
            label="CSD Registered"
            value={`${csdRegisteredCount} / 25`}
            sub="Central Supplier Database"
            accent="#2563eb"
          />
        </Link>
        <Link href="/audit">
          <CompactKpi
            label="Audit Events"
            value={auditEventsToday.toLocaleString('en-ZA')}
            sub="last 24 hours"
            accent="#7c3aed"
          />
        </Link>
      </div>

      {/* Demand Windows KPI strip */}
      {openDemandWindowCount > 0 && (
        <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
          <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full" style={{ background: '#22c55e' }} />
              <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>
                {openDemandWindowCount} Open Demand Window{openDemandWindowCount > 1 ? 's' : ''}
              </h2>
            </div>
            <Link href="/demand-windows" className="text-xs font-medium" style={{ color: '#1e6e25' }}>View all →</Link>
          </div>
          <div className="grid grid-cols-3 divide-x divide-slate-100">
            <div className="px-5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>Participants Notified</p>
              <p className="text-xl font-bold mt-0.5" style={{ color: '#0f172a', letterSpacing: '-0.03em' }}>{dwTotalParticipants}</p>
            </div>
            <div className="px-5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>Response Rate</p>
              <p className="text-xl font-bold mt-0.5" style={{ color: dwResponseRate >= 80 ? '#22c55e' : dwResponseRate >= 50 ? '#f59e0b' : '#ef4444', letterSpacing: '-0.03em' }}>{dwResponseRate}%</p>
            </div>
            <div className="px-5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>Have Ordered</p>
              <p className="text-xl font-bold mt-0.5" style={{ color: '#0f172a', letterSpacing: '-0.03em' }}>{dwTotalOrdered} / {dwTotalParticipants}</p>
            </div>
          </div>
        </div>
      )}

      {/* Main 2/3 + 1/3 grid */}
      <div className="grid grid-cols-3 gap-4">

        {/* Left: Recent orders */}
        <div className="col-span-2 bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
          <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
            <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>Recent Orders</h2>
            <Link href="/orders" className="text-xs font-medium" style={{ color: '#1e6e25' }}>View all →</Link>
          </div>
          {recentOrders.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-sm" style={{ color: '#94a3b8' }}>No orders yet.</p>
              <Link href="/orders/new" className="text-xs font-medium mt-1 inline-block" style={{ color: '#1e6e25' }}>Create first order →</Link>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                  {['Facility', 'District', 'Lines', 'Status'].map((h, i) => (
                    <th key={h} className={`${i === 2 ? 'text-right' : 'text-left'} px-5 py-2 text-[10px] font-bold uppercase tracking-widest`} style={{ color: '#94a3b8', background: '#f8fafc' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order, i) => {
                  const s = STATUS_STYLES[order.status] ?? STATUS_STYLES['DRAFT']
                  return (
                    <tr key={order.id} style={{ borderBottom: i < recentOrders.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                      <td className="px-5 py-2 font-medium text-xs" style={{ color: '#1e293b' }}>{order.facility?.name ?? '—'}</td>
                      <td className="px-5 py-2 text-xs" style={{ color: '#64748b' }}>{order.facility?.district?.name ?? '—'}</td>
                      <td className="px-5 py-2 text-right text-xs font-mono" style={{ color: '#475569' }}>{order.lines.length}</td>
                      <td className="px-5 py-2">
                        <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold" style={{ background: s.bg, color: s.color }}>{s.label}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-3">

          {/* Active funds */}
          <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
            <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
              <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>Active Funds</h2>
              <Link href="/funds" className="text-xs font-medium" style={{ color: '#1e6e25' }}>View all →</Link>
            </div>
            {activeFunds.length === 0 ? (
              <div className="px-4 py-4 text-center">
                <p className="text-xs" style={{ color: '#94a3b8' }}>No active donor funds.</p>
              </div>
            ) : (
              <div>
                {activeFunds.map((f) => {
                  const daysLeft = f.endDate ? Math.ceil((f.endDate.getTime() - now.getTime()) / 86400000) : null
                  return (
                    <div key={f.id} className="px-4 py-2.5 flex items-center justify-between" style={{ borderBottom: '1px solid #f8fafc' }}>
                      <div>
                        <p className="text-xs font-semibold" style={{ color: '#1e293b' }}>{f.donorName}</p>
                        {daysLeft !== null && (
                          <p className="text-[10px] mt-0.5" style={{ color: daysLeft < 60 ? '#ef4444' : '#94a3b8' }}>
                            {daysLeft > 0 ? `${daysLeft}d remaining` : 'Expired'}
                          </p>
                        )}
                      </div>
                      <p className="text-xs font-bold" style={{ color: '#0f172a' }}>
                        {f.currency === 'USD' ? '$' : f.currency + ' '}{f.amountCommitted.toLocaleString('en-ZA', { maximumFractionDigits: 0 })}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Order pipeline */}
          <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
            <div className="px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
              <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>Order Pipeline</h2>
            </div>
            <div className="px-4 py-3 space-y-2">
              {ORDER_PIPELINE.map((stage) => {
                const count = ordersByStatus[stage.key] ?? 0
                const pct = totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0
                return (
                  <div key={stage.key}>
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-[10px] font-medium" style={{ color: '#64748b' }}>{stage.label}</span>
                      <span className="text-[10px] font-bold font-mono" style={{ color: count > 0 ? '#0f172a' : '#cbd5e1' }}>{count}</span>
                    </div>
                    <div className="h-1 rounded-full" style={{ background: '#f1f5f9' }}>
                      <div className="h-1 rounded-full transition-all" style={{ width: `${pct}%`, background: stage.color }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Delivery status */}
          <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
            <div className="px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
              <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>Delivery Status</h2>
            </div>
            <div className="px-4 py-3 space-y-2">
              {[
                { label: 'Pending dispatch', value: deliveriesByStatus['PENDING'] ?? 0,   color: '#94a3b8' },
                { label: 'In transit',       value: inTransit,                             color: '#f97316' },
                { label: 'Arrived / POD',    value: deliveriesByStatus['ARRIVED'] ?? 0,   color: '#f59e0b' },
                { label: 'Confirmed',         value: deliveriesByStatus['DELIVERED'] ?? 0, color: '#22c55e' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full" style={{ background: row.color }} />
                    <span className="text-[10px]" style={{ color: '#64748b' }}>{row.label}</span>
                  </div>
                  <span className="text-[10px] font-bold font-mono" style={{ color: '#0f172a' }}>{row.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Stock expiry alerts */}
          {stockAlerts.length > 0 && (
            <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #fecaca' }}>
              <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: '1px solid #fef2f2', background: '#fef2f2' }}>
                <div className="w-1.5 h-1.5 rounded-full" style={{ background: '#ef4444' }} />
                <h2 className="text-sm font-semibold" style={{ color: '#991b1b' }}>Expiry Alerts</h2>
              </div>
              <div>
                {stockAlerts.map((sl) => {
                  const days = Math.ceil((sl.expiryDate.getTime() - now.getTime()) / 86400000)
                  return (
                    <div key={sl.id} className="px-4 py-2.5 flex items-center justify-between" style={{ borderBottom: '1px solid #fef2f2' }}>
                      <p className="text-xs font-medium" style={{ color: '#1e293b' }}>{sl.product.name}</p>
                      <span className="text-[10px] font-bold" style={{ color: days < 30 ? '#ef4444' : '#f59e0b' }}>{days}d</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Stock position by product */}
      {stockProductRows.length > 0 && (
        <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
          <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
            <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>Stock Position — by Product</h2>
            <Link href="/inventory" className="text-xs font-medium" style={{ color: '#1e6e25' }}>Full inventory →</Link>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                {[
                  { h: 'Product',   align: 'left'  },
                  { h: 'On Hand',   align: 'right' },
                  { h: 'Allocated', align: 'right' },
                  { h: 'Available', align: 'right' },
                  { h: 'Utilised',  align: 'right' },
                ].map(({ h, align }) => (
                  <th key={h} className={`text-${align} px-5 py-2 text-[10px] font-bold uppercase tracking-widest`} style={{ color: '#94a3b8', background: '#f8fafc' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stockProductRows.map((p, i) => {
                const available = p.onHand - p.allocated
                const utilised = p.onHand > 0 ? Math.round((p.allocated / p.onHand) * 100) : 0
                return (
                  <tr key={p.name} style={{ borderBottom: i < stockProductRows.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                    <td className="px-5 py-2.5 font-medium text-xs" style={{ color: '#1e293b' }}>{p.name}</td>
                    <td className="px-5 py-2.5 text-right text-xs font-mono" style={{ color: '#475569' }}>{p.onHand.toLocaleString()}</td>
                    <td className="px-5 py-2.5 text-right text-xs font-mono" style={{ color: '#8b5cf6' }}>{p.allocated.toLocaleString()}</td>
                    <td className="px-5 py-2.5 text-right text-xs font-bold font-mono" style={{ color: '#22c55e' }}>{available.toLocaleString()}</td>
                    <td className="px-5 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 h-1.5 rounded-full" style={{ background: '#f1f5f9' }}>
                          <div className="h-1.5 rounded-full" style={{ width: `${utilised}%`, background: utilised > 80 ? '#ef4444' : utilised > 50 ? '#f59e0b' : '#22c55e' }} />
                        </div>
                        <span className="text-[10px] font-bold w-8 text-right" style={{ color: utilised > 80 ? '#ef4444' : utilised > 50 ? '#f59e0b' : '#22c55e' }}>{utilised}%</span>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function CompactKpi({ label, value, sub, accent, urgent }: {
  label: string; value: string; sub: string; accent: string; urgent?: boolean
}) {
  return (
    <div className="bg-white rounded-xl p-4 relative overflow-hidden" style={{ border: `1px solid ${urgent ? '#fde68a' : '#e2e8f0'}`, background: urgent ? '#fffbeb' : '#fff' }}>
      <div className="absolute top-0 left-0 w-1 h-full rounded-l-xl" style={{ background: accent }} />
      <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{label}</p>
      <p className="text-2xl font-bold mt-1" style={{ color: '#0f172a', letterSpacing: '-0.03em' }}>{value}</p>
      <p className="text-[10px] mt-0.5" style={{ color: urgent ? '#92400e' : '#94a3b8' }}>{sub}</p>
    </div>
  )
}
