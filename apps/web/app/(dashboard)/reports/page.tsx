import Link from 'next/link'
import { prisma } from '@/lib/prisma'

export default async function ReportsPage() {
  const now = new Date()
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)

  const [
    orderSummary,
    deliverySummary,
    consumptionSummary,
    recentConsumption,
    ordersByMonth,
  ] = await Promise.all([
    prisma.order.groupBy({ by: ['status'], _count: { id: true } }),
    prisma.delivery.groupBy({ by: ['status'], _count: { id: true } }),
    prisma.consumptionLog.aggregate({
      _sum: { quantityConsumed: true },
      _count: { id: true },
    }),
    // Consumption totals by product (all time)
    prisma.consumptionLog.groupBy({
      by: ['productId'],
      _sum: { quantityConsumed: true },
      _count: { id: true },
      orderBy: { _sum: { quantityConsumed: 'desc' } },
    }),
    // Orders this month vs last month
    prisma.order.groupBy({
      by: ['status'],
      where: { createdAt: { gte: lastMonthStart } },
      _count: { id: true },
    }),
  ])

  const [products, facilities] = await Promise.all([
    prisma.product.findMany({ where: { active: true }, select: { id: true, name: true } }),
    prisma.healthFacility.findMany({
      where: { active: true, onboarded: true },
      include: { district: true },
      orderBy: [{ district: { name: 'asc' } }, { name: 'asc' }],
    }),
  ])

  const productMap = Object.fromEntries(products.map((p) => [p.id, p.name]))
  const ordersByStatus = Object.fromEntries(orderSummary.map((r) => [r.status, r._count.id]))
  const deliveriesByStatus = Object.fromEntries(deliverySummary.map((r) => [r.status, r._count.id]))

  const totalOrders = orderSummary.reduce((s, r) => s + r._count.id, 0)
  const totalDeliveries = deliverySummary.reduce((s, r) => s + r._count.id, 0)
  const totalConsumed = consumptionSummary._sum.quantityConsumed ?? 0
  const totalLogs = consumptionSummary._count.id

  const ORDER_STATUSES = ['DRAFT','SUBMITTED','UNDER_REVIEW','APPROVED','ALLOCATED','DISPATCHED','PARTIALLY_DELIVERED','DELIVERED','CANCELLED']
  const ORDER_STATUS_LABELS: Record<string, string> = {
    DRAFT:'Draft', SUBMITTED:'Submitted', UNDER_REVIEW:'Under Review', APPROVED:'Approved',
    ALLOCATED:'Allocated', DISPATCHED:'Dispatched', PARTIALLY_DELIVERED:'Part. Delivered',
    DELIVERED:'Delivered', CANCELLED:'Cancelled',
  }
  const ORDER_STATUS_COLORS: Record<string, string> = {
    DRAFT:'#94a3b8', SUBMITTED:'#3b82f6', UNDER_REVIEW:'#f59e0b', APPROVED:'#8b5cf6',
    ALLOCATED:'#06b6d4', DISPATCHED:'#f97316', PARTIALLY_DELIVERED:'#f59e0b',
    DELIVERED:'#22c55e', CANCELLED:'#ef4444',
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Reports</h1>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Programme summary · RT75-2025 · Gauteng Pilot</p>
        </div>
        <div className="flex gap-2">
          <a
            href="/api/v1/reports/consumption"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors"
            style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' }}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Export Consumption CSV
          </a>
          <a
            href="/api/v1/reports/orders"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors"
            style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' }}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Export Orders CSV
          </a>
        </div>
      </div>

      {/* Top KPI strip */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'Total Orders', value: totalOrders, sub: `${ordersByStatus['DELIVERED'] ?? 0} delivered`, color: '#0f172a', accent: '#3b82f6' },
          { label: 'Total Deliveries', value: totalDeliveries, sub: `${deliveriesByStatus['DELIVERED'] ?? 0} confirmed`, color: '#0f172a', accent: '#22c55e' },
          { label: 'Consumption Logs', value: totalLogs, sub: `${facilities.length} facilities reporting`, color: '#0f172a', accent: '#8b5cf6' },
          { label: 'Units Consumed', value: totalConsumed.toLocaleString(), sub: 'across all logged periods', color: '#0f172a', accent: '#f97316' },
        ].map(({ label, value, sub, accent }) => (
          <div key={label} className="bg-white rounded-xl p-4 relative overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
            <div className="absolute top-0 left-0 w-1 h-full rounded-l-xl" style={{ background: accent }} />
            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{label}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: '#0f172a', letterSpacing: '-0.03em' }}>{value}</p>
            <p className="text-[10px] mt-0.5" style={{ color: '#94a3b8' }}>{sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-4">

        {/* Order status breakdown */}
        <div className="col-span-1 bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
          <div className="px-5 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
            <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>Orders by Status</h2>
          </div>
          <div className="px-5 py-3 space-y-3">
            {ORDER_STATUSES.map((status) => {
              const count = ordersByStatus[status] ?? 0
              const pct = totalOrders > 0 ? (count / totalOrders) * 100 : 0
              return (
                <div key={status}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs" style={{ color: '#475569' }}>{ORDER_STATUS_LABELS[status]}</span>
                    <span className="text-xs font-bold font-mono" style={{ color: count > 0 ? '#0f172a' : '#cbd5e1' }}>{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full" style={{ background: '#f1f5f9' }}>
                    <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, background: ORDER_STATUS_COLORS[status] }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Consumption by product */}
        <div className="col-span-2 bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
          <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
            <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>Consumption by Product</h2>
            <span className="text-[10px]" style={{ color: '#94a3b8' }}>All periods · all facilities</span>
          </div>
          {recentConsumption.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm" style={{ color: '#94a3b8' }}>No consumption data yet.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                  {['Product', 'Log Entries', 'Total Consumed', 'Share'].map((h, i) => (
                    <th key={h} className={`${i > 0 ? 'text-right' : 'text-left'} px-5 py-2 text-[10px] font-bold uppercase tracking-widest`} style={{ color: '#94a3b8', background: '#f8fafc' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentConsumption.map((row, i) => {
                  const qty = row._sum.quantityConsumed ?? 0
                  const pct = totalConsumed > 0 ? Math.round((qty / totalConsumed) * 100) : 0
                  return (
                    <tr key={row.productId} style={{ borderBottom: i < recentConsumption.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                      <td className="px-5 py-2.5 font-medium text-xs" style={{ color: '#1e293b' }}>{productMap[row.productId] ?? row.productId}</td>
                      <td className="px-5 py-2.5 text-right text-xs font-mono" style={{ color: '#64748b' }}>{row._count.id}</td>
                      <td className="px-5 py-2.5 text-right text-xs font-bold font-mono" style={{ color: '#0f172a' }}>{qty.toLocaleString()}</td>
                      <td className="px-5 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-20 h-1.5 rounded-full" style={{ background: '#f1f5f9' }}>
                            <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, background: '#1e6e25' }} />
                          </div>
                          <span className="text-[10px] font-bold w-7 text-right" style={{ color: '#64748b' }}>{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Facility reporting status */}
      <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
        <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
          <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>Facility Reporting Status</h2>
          <span className="text-[10px]" style={{ color: '#94a3b8' }}>{facilities.length} onboarded facilities</span>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
              {['Facility', 'Code', 'District', 'Orders', 'Deliveries'].map((h, i) => (
                <th key={h} className={`${i > 2 ? 'text-right' : 'text-left'} px-5 py-2 text-[10px] font-bold uppercase tracking-widest`} style={{ color: '#94a3b8', background: '#f8fafc' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {facilities.slice(0, 20).map((f, i) => (
              <tr key={f.id} style={{ borderBottom: i < Math.min(facilities.length, 20) - 1 ? '1px solid #f8fafc' : 'none' }}>
                <td className="px-5 py-2 font-medium text-xs" style={{ color: '#1e293b' }}>{f.name}</td>
                <td className="px-5 py-2 text-xs font-mono" style={{ color: '#64748b' }}>{f.facilityCode}</td>
                <td className="px-5 py-2 text-xs" style={{ color: '#64748b' }}>{f.district.name}</td>
                <td className="px-5 py-2 text-right text-xs font-mono" style={{ color: '#475569' }}>—</td>
                <td className="px-5 py-2 text-right text-xs font-mono" style={{ color: '#475569' }}>—</td>
              </tr>
            ))}
          </tbody>
        </table>
        {facilities.length > 20 && (
          <div className="px-5 py-2.5" style={{ borderTop: '1px solid #f1f5f9' }}>
            <p className="text-[10px]" style={{ color: '#94a3b8' }}>Showing 20 of {facilities.length} facilities. Export CSV for full list.</p>
          </div>
        )}
      </div>
    </div>
  )
}
