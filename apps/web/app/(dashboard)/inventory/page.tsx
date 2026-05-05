import Link from 'next/link'
import { prisma } from '@/lib/prisma'

export default async function InventoryPage() {
  const [warehouses, stockLevels] = await Promise.all([
    prisma.warehouse.findMany({
      include: { province: true },
      orderBy: [{ active: 'desc' }, { code: 'asc' }],
    }),
    prisma.stockLevel.findMany({
      include: { product: true, warehouse: true },
      orderBy: [{ warehouse: { code: 'asc' } }, { product: { name: 'asc' } }],
    }),
  ])

  const totalOnHand = stockLevels.reduce((sum, s) => sum + s.quantityOnHand, 0)
  const totalAllocated = stockLevels.reduce((sum, s) => sum + s.quantityAllocated, 0)
  const totalAvailable = totalOnHand - totalAllocated

  const activeWarehouses = warehouses.filter((w) => w.active)
  const stockByWarehouse = warehouses.reduce<Record<string, typeof stockLevels>>(
    (acc, w) => {
      acc[w.id] = stockLevels.filter((s) => s.warehouseId === w.id)
      return acc
    },
    {}
  )

  const now = new Date()
  const in90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000)

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Inventory</h1>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Stock on hand across all NHSCP warehouse hubs</p>
        </div>
        <Link href="/inventory/receive" className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-semibold rounded-lg text-white transition-colors" style={{ background: '#1e6e25' }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14M5 12l7 7 7-7" />
          </svg>
          Receive Stock
        </Link>
      </div>

      {/* Compact stat bar */}
      <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
        <div className="grid grid-cols-4 divide-x" style={{ borderColor: '#f1f5f9' }}>
          {[
            { label: 'Total On Hand', value: totalOnHand > 0 ? totalOnHand.toLocaleString() : '—', color: '#0f172a', sub: 'across all hubs' },
            { label: 'Available', value: totalAvailable > 0 ? totalAvailable.toLocaleString() : '—', color: '#22c55e', sub: 'unallocated units' },
            { label: 'Allocated', value: totalAllocated > 0 ? totalAllocated.toLocaleString() : '—', color: '#8b5cf6', sub: 'reserved for orders' },
            { label: 'Active Hubs', value: activeWarehouses.length.toString(), color: '#0f172a', sub: `of ${warehouses.length} warehouses` },
          ].map(({ label, value, color, sub }) => (
            <div key={label} className="px-5 py-3.5">
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{label}</p>
              <p className="text-2xl font-bold mt-0.5" style={{ color, letterSpacing: '-0.03em' }}>{value}</p>
              <p className="text-[10px] mt-0.5" style={{ color: '#94a3b8' }}>{sub}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Per-warehouse sections */}
      {warehouses.map((warehouse) => {
        const lines = stockByWarehouse[warehouse.id] ?? []
        const whOnHand = lines.reduce((sum, s) => sum + s.quantityOnHand, 0)
        const whAllocated = lines.reduce((sum, s) => sum + s.quantityAllocated, 0)
        const expiringSoon = lines.filter((s) => s.expiryDate <= in90Days && s.quantityOnHand > 0)

        return (
          <div key={warehouse.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            {/* Warehouse header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50">
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${warehouse.active ? 'bg-green-500' : 'bg-gray-300'}`} />
                <div>
                  <span className="text-sm font-semibold text-gray-900">{warehouse.name}</span>
                  <span className="ml-2 text-xs text-gray-400 font-mono">{warehouse.code}</span>
                </div>
                <span className="px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-600 rounded-full">
                  {warehouse.province.name}
                </span>
                {!warehouse.active && (
                  <span className="px-2 py-0.5 text-xs font-medium bg-amber-50 text-amber-700 rounded-full">
                    Inactive
                  </span>
                )}
              </div>
              <div className="flex items-center gap-6 text-sm">
                <span className="text-gray-500">
                  <span className="font-semibold text-gray-900">{whOnHand.toLocaleString()}</span> on hand
                </span>
                <span className="text-gray-500">
                  <span className="font-semibold text-gray-900">{(whOnHand - whAllocated).toLocaleString()}</span> available
                </span>
                {expiringSoon.length > 0 && (
                  <span className="px-2 py-0.5 text-xs font-medium bg-red-50 text-red-700 rounded-full">
                    {expiringSoon.length} batch{expiringSoon.length > 1 ? 'es' : ''} expiring &lt;90d
                  </span>
                )}
              </div>
            </div>

            {/* Stock lines */}
            {lines.length === 0 ? (
              <div className="px-6 py-8 text-center text-sm text-gray-400">
                {warehouse.active
                  ? 'No stock received yet. Use "Receive Stock" to record incoming batches.'
                  : 'Hub not yet activated.'}
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-50">
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Product</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">SKU</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Batch</th>
                    <th className="text-right px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">On Hand</th>
                    <th className="text-right px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Allocated</th>
                    <th className="text-right px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Available</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Expiry</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((sl) => {
                    const available = sl.quantityOnHand - sl.quantityAllocated
                    const isExpiringSoon = sl.expiryDate <= in90Days
                    const isExpired = sl.expiryDate < now
                    return (
                      <tr key={sl.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-2 font-medium text-xs text-gray-900">{sl.product.name}</td>
                        <td className="px-6 py-2 text-gray-500 font-mono text-xs">{sl.product.sku}</td>
                        <td className="px-6 py-2 text-gray-600 font-mono text-xs">{sl.batchNumber}</td>
                        <td className="px-6 py-2 text-right font-semibold text-xs text-gray-900">{sl.quantityOnHand.toLocaleString()}</td>
                        <td className="px-6 py-2 text-right text-xs text-purple-700">{sl.quantityAllocated.toLocaleString()}</td>
                        <td className="px-6 py-2 text-right text-xs text-green-700 font-semibold">{available.toLocaleString()}</td>
                        <td className="px-6 py-2">
                          <span className={`text-xs font-medium ${isExpired ? 'text-red-600' : isExpiringSoon ? 'text-amber-600' : 'text-gray-500'}`}>
                            {isExpired && '⚠ '}
                            {sl.expiryDate.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        )
      })}
    </div>
  )
}
