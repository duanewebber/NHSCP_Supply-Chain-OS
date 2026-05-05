import { prisma } from '@/lib/prisma'
import { logConsumption } from './actions'

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
]

function getRecentMonths(n = 6) {
  const months: { year: number; month: number; label: string }[] = []
  const now = new Date()
  for (let i = 0; i < n; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    months.push({ year: d.getFullYear(), month: d.getMonth() + 1, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}` })
  }
  return months
}

export default async function ConsumptionPage() {
  const now = new Date()

  const [facilities, products, recentLogs, stockLevels] = await Promise.all([
    prisma.healthFacility.findMany({
      where: { active: true, onboarded: true },
      include: { district: true },
      orderBy: [{ district: { name: 'asc' } }, { name: 'asc' }],
    }),
    prisma.product.findMany({ where: { active: true }, orderBy: { name: 'asc' } }),
    prisma.consumptionLog.findMany({
      include: { facility: { include: { district: true } }, product: true },
      orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }, { createdAt: 'desc' }],
      take: 100,
    }),
    prisma.stockLevel.findMany({
      where: { facilityId: { not: null } },
      select: { facilityId: true, productId: true, quantityOnHand: true, quantityAllocated: true },
    }),
  ])

  // Stock available by facility+product
  const stockByKey = new Map<string, number>()
  for (const sl of stockLevels) {
    if (!sl.facilityId) continue
    const key = `${sl.facilityId}__${sl.productId}`
    stockByKey.set(key, (stockByKey.get(key) ?? 0) + Math.max(0, sl.quantityOnHand - sl.quantityAllocated))
  }

  // Group logs by facility+product, sorted by period desc
  const logsByKey = new Map<string, typeof recentLogs>()
  for (const log of recentLogs) {
    const key = `${log.facilityId}__${log.productId}`
    if (!logsByKey.has(key)) logsByKey.set(key, [])
    logsByKey.get(key)!.push(log)
  }

  // Reorder alerts (< 2 months cover)
  type AlertRow = { facilityName: string; productName: string; avgQty: number; stockAvail: number; monthsCover: number }
  const alerts: AlertRow[] = []

  // Coverage summary by product (aggregate across all facilities)
  type CoverageRow = {
    productId: string
    productName: string
    totalAvg: number   // sum of per-facility avg consumption
    totalStock: number
    monthsCover: number
    trend: 'up' | 'down' | 'flat' // based on last period vs prior period
    facilityCount: number
  }
  const productCoverage = new Map<string, { name: string; avgSum: number; stockSum: number; periodQtys: number[][]; facilityCount: number }>()

  for (const [key, logs] of logsByKey) {
    const qtys = logs.map((l) => l.quantityConsumed)
    const avg = Math.round(qtys.slice(0, 3).reduce((s, q) => s + q, 0) / Math.min(qtys.length, 3))
    if (avg === 0) continue
    const stockAvail = stockByKey.get(key) ?? 0
    const monthsCover = stockAvail / avg

    if (monthsCover < 2) {
      const firstLog = logs[0]
      alerts.push({
        facilityName: firstLog.facility.name,
        productName: firstLog.product.name,
        avgQty: avg,
        stockAvail,
        monthsCover: Math.round(monthsCover * 10) / 10,
      })
    }

    // Aggregate into product coverage
    const productId = logs[0].productId
    const productName = logs[0].product.name
    const existing = productCoverage.get(productId)
    if (existing) {
      existing.avgSum += avg
      existing.stockSum += stockAvail
      existing.facilityCount++
      // Keep per-period qtys for trend (first 2 periods)
      if (logs.length >= 2) existing.periodQtys.push([logs[0].quantityConsumed, logs[1].quantityConsumed])
    } else {
      productCoverage.set(productId, {
        name: productName,
        avgSum: avg,
        stockSum: stockAvail,
        facilityCount: 1,
        periodQtys: logs.length >= 2 ? [[logs[0].quantityConsumed, logs[1].quantityConsumed]] : [],
      })
    }
  }

  const coverageRows: CoverageRow[] = [...productCoverage.entries()]
    .map(([productId, data]) => {
      const monthsCover = data.avgSum > 0 ? data.stockSum / data.avgSum : Infinity
      // Trend: compare avg of latest vs prior across facilities
      let trend: 'up' | 'down' | 'flat' = 'flat'
      if (data.periodQtys.length > 0) {
        const latestSum = data.periodQtys.reduce((s, [a]) => s + a, 0)
        const priorSum = data.periodQtys.reduce((s, [, b]) => s + b, 0)
        if (latestSum > priorSum * 1.05) trend = 'up'
        else if (latestSum < priorSum * 0.95) trend = 'down'
      }
      return {
        productId,
        productName: data.name,
        totalAvg: data.avgSum,
        totalStock: data.stockSum,
        monthsCover: Math.round(monthsCover * 10) / 10,
        trend,
        facilityCount: data.facilityCount,
      }
    })
    .sort((a, b) => a.monthsCover - b.monthsCover)

  alerts.sort((a, b) => a.monthsCover - b.monthsCover)

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Consumption</h1>
        <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Monthly product consumption at facility level</p>
      </div>

      <div className="grid grid-cols-3 gap-5">

        {/* Log form */}
        <div className="col-span-1">
          <div className="bg-white rounded-xl border border-gray-200 p-5 sticky top-5">
            <h2 className="text-sm font-semibold text-gray-900 mb-4">Log Monthly Consumption</h2>
            <form action={logConsumption} className="space-y-3">
              <div>
                <label htmlFor="facilityId" className="block text-xs font-medium text-gray-700 mb-1">
                  Facility <span className="text-red-500">*</span>
                </label>
                <select id="facilityId" name="facilityId" required className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white">
                  <option value="">Select facility…</option>
                  {facilities.map((f) => (
                    <option key={f.id} value={f.id}>{f.name} ({f.facilityCode})</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="productId" className="block text-xs font-medium text-gray-700 mb-1">
                  Product <span className="text-red-500">*</span>
                </label>
                <select id="productId" name="productId" required className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white">
                  <option value="">Select product…</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Period <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select name="periodMonth" required defaultValue={now.getMonth() + 1} className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white">
                    {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                  <select name="periodYear" required defaultValue={now.getFullYear()} className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white">
                    {[now.getFullYear(), now.getFullYear() - 1].map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="quantityConsumed" className="block text-xs font-medium text-gray-700 mb-1">
                  Quantity Consumed <span className="text-red-500">*</span>
                </label>
                <input id="quantityConsumed" name="quantityConsumed" type="number" min={0} required placeholder="0"
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500" />
              </div>

              <div>
                <label htmlFor="notes" className="block text-xs font-medium text-gray-700 mb-1">
                  Notes <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <textarea id="notes" name="notes" rows={2} placeholder="e.g. Includes wastage from damaged stock"
                  className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none" />
              </div>

              <button type="submit" className="w-full px-4 py-2 text-sm font-semibold rounded-lg text-white transition-colors" style={{ background: '#1e6e25' }}>
                Save Log
              </button>
            </form>
          </div>
        </div>

        {/* Right column */}
        <div className="col-span-2 space-y-4">

          {/* Reorder alerts */}
          {alerts.length > 0 && (
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid #fde68a', background: '#fffbeb' }}>
              <div className="flex items-center gap-2 px-4 py-3" style={{ borderBottom: '1px solid #fde68a' }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                  <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
                <h3 className="text-xs font-bold" style={{ color: '#92400e' }}>
                  Reorder Alerts — {alerts.length} facility/product {alerts.length === 1 ? 'combination' : 'combinations'} at risk
                </h3>
              </div>
              <div>
                {alerts.slice(0, 6).map((a) => (
                  <div key={`${a.facilityName}__${a.productName}`} className="flex items-center justify-between px-4 py-2" style={{ borderBottom: '1px solid #fef3c7' }}>
                    <div>
                      <span className="text-xs font-medium" style={{ color: '#92400e' }}>{a.facilityName}</span>
                      <span className="text-xs ml-1.5" style={{ color: '#b45309' }}>— {a.productName}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[10px]" style={{ color: '#b45309' }}>{a.stockAvail.toLocaleString()} units · avg {a.avgQty.toLocaleString()}/mo</span>
                      <span className="text-xs font-bold" style={{ color: a.monthsCover < 1 ? '#ef4444' : '#d97706' }}>
                        {a.monthsCover < 1 ? 'CRITICAL' : `${a.monthsCover}mo`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Product coverage summary */}
          {coverageRows.length > 0 && (
            <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
              <div className="px-5 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
                <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>Coverage Summary — by Product</h2>
                <p className="text-[10px] mt-0.5" style={{ color: '#94a3b8' }}>Aggregated across all reporting facilities · avg of last 3 logs per facility</p>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                    {[
                      { h: 'Product',        align: 'left'  },
                      { h: 'Facilities',     align: 'right' },
                      { h: 'Avg / mo',       align: 'right' },
                      { h: 'Stock Avail',    align: 'right' },
                      { h: 'Months Cover',   align: 'right' },
                      { h: 'Trend',          align: 'center'},
                    ].map(({ h, align }) => (
                      <th key={h} className={`text-${align} px-5 py-2 text-[10px] font-bold uppercase tracking-widest`} style={{ color: '#94a3b8', background: '#f8fafc' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {coverageRows.map((row, i) => {
                    const coverColor = row.monthsCover < 1 ? '#ef4444' : row.monthsCover < 2 ? '#f59e0b' : '#22c55e'
                    const trendIcon = row.trend === 'up' ? '↑' : row.trend === 'down' ? '↓' : '→'
                    const trendColor = row.trend === 'up' ? '#ef4444' : row.trend === 'down' ? '#22c55e' : '#94a3b8'
                    const coverDisplay = row.monthsCover === Infinity ? '∞' : row.monthsCover.toFixed(1)
                    return (
                      <tr key={row.productId} style={{ borderBottom: i < coverageRows.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                        <td className="px-5 py-2.5 font-medium text-xs" style={{ color: '#1e293b' }}>{row.productName}</td>
                        <td className="px-5 py-2.5 text-right text-xs font-mono" style={{ color: '#64748b' }}>{row.facilityCount}</td>
                        <td className="px-5 py-2.5 text-right text-xs font-mono" style={{ color: '#475569' }}>{row.totalAvg.toLocaleString()}</td>
                        <td className="px-5 py-2.5 text-right text-xs font-mono" style={{ color: '#475569' }}>{row.totalStock.toLocaleString()}</td>
                        <td className="px-5 py-2.5 text-right">
                          <span className="text-xs font-bold" style={{ color: coverColor }}>{coverDisplay}mo</span>
                        </td>
                        <td className="px-5 py-2.5 text-center">
                          <span className="text-sm font-bold" style={{ color: trendColor }}>{trendIcon}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Recent logs */}
          <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
            <div className="px-5 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid #f1f5f9' }}>
              <h2 className="text-sm font-semibold" style={{ color: '#0f172a' }}>Recent Logs</h2>
              <span className="text-[10px]" style={{ color: '#94a3b8' }}>Last {recentLogs.length} entries</span>
            </div>
            {recentLogs.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm" style={{ color: '#94a3b8' }}>No consumption logs yet.</p>
                <p className="text-xs mt-1" style={{ color: '#94a3b8' }}>Use the form to record your first monthly entry.</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                    {['Period', 'Facility', 'District', 'Product', 'Qty'].map((h, i) => (
                      <th key={h} className={`${i === 4 ? 'text-right' : 'text-left'} px-5 py-2 text-[10px] font-bold uppercase tracking-widest`} style={{ color: '#94a3b8', background: '#f8fafc' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentLogs.map((log, i) => (
                    <tr key={log.id} style={{ borderBottom: i < recentLogs.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                      <td className="px-5 py-2 text-xs font-mono" style={{ color: '#64748b' }}>
                        {MONTHS[log.periodMonth - 1].slice(0, 3)} {log.periodYear}
                      </td>
                      <td className="px-5 py-2 text-xs font-medium" style={{ color: '#1e293b' }}>{log.facility.name}</td>
                      <td className="px-5 py-2 text-xs" style={{ color: '#64748b' }}>{log.facility.district.name}</td>
                      <td className="px-5 py-2 text-xs" style={{ color: '#64748b' }}>{log.product.name}</td>
                      <td className="px-5 py-2 text-right text-xs font-bold font-mono" style={{ color: '#0f172a' }}>{log.quantityConsumed.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
