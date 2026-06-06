import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { createOrder } from '../actions'
import { getProgrammeContext } from '@/lib/programme'

export default async function NewOrderPage() {
  const ctx = await getProgrammeContext()

  const [facilities, funds, stockLines] = await Promise.all([
    prisma.healthFacility.findMany({
      where: { active: true, onboarded: true },
      include: { district: true },
      orderBy: [{ district: { name: 'asc' } }, { name: 'asc' }],
    }),
    prisma.fund.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { donorName: 'asc' },
      select: { id: true, fundRef: true, donorName: true, currency: true, amountCommitted: true },
    }),
    // Only products with available stock
    prisma.stockLevel.findMany({
      where: { warehouseId: { not: null } },
      include: { product: true },
      orderBy: { product: { name: 'asc' } },
    }),
  ])

  // Aggregate available per product across all warehouses
  const productAvailability = new Map<string, { product: typeof stockLines[0]['product']; available: number; onHand: number }>()
  for (const sl of stockLines) {
    const avail = sl.quantityOnHand - sl.quantityAllocated
    const existing = productAvailability.get(sl.productId)
    if (existing) {
      existing.available += avail
      existing.onHand += sl.quantityOnHand
    } else {
      productAvailability.set(sl.productId, { product: sl.product, available: avail, onHand: sl.quantityOnHand })
    }
  }
  const availableProducts = [...productAvailability.values()].filter((p) => p.available > 0)

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/orders" className="text-gray-400 hover:text-gray-600 transition-colors">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900">New Order</h1>
          <p className="text-sm text-gray-500 mt-0.5">Create a replenishment order for a facility — {ctx.programmeName}</p>
        </div>
      </div>

      {availableProducts.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <p className="text-sm font-medium text-gray-700">No stock available to order</p>
          <p className="text-xs text-gray-400 mt-1">Receive stock at a warehouse hub first</p>
          <Link href="/inventory/receive" className="mt-4 inline-block text-sm text-brand-600 hover:underline">
            Receive Stock →
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-1">Order Details</h2>
          <p className="text-sm text-gray-500 mb-6">Select the facility and products to replenish.</p>

          <form action={createOrder} className="space-y-6">
            <input type="hidden" name="programmeId" value={ctx.programmeId} />

            {/* Facility */}
            <div>
              <label htmlFor="facilityId" className="block text-sm font-medium text-gray-700 mb-1">
                Facility <span className="text-red-500">*</span>
              </label>
              <select
                id="facilityId"
                name="facilityId"
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
              >
                <option value="">Select facility…</option>
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} — {f.district.name} ({f.facilityCode})
                  </option>
                ))}
              </select>
            </div>

            {/* Donor fund */}
            {funds.length > 0 && (
              <div>
                <label htmlFor="fundId" className="block text-sm font-medium text-gray-700 mb-1">
                  Donor Fund <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <select
                  id="fundId"
                  name="fundId"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
                >
                  <option value="">Not linked to a fund</option>
                  {funds.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.donorName} — {f.fundRef}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Required by */}
            <div>
              <label htmlFor="requiredBy" className="block text-sm font-medium text-gray-700 mb-1">
                Required By <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                id="requiredBy"
                name="requiredBy"
                type="date"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            {/* Product lines */}
            <div>
              <p className="text-sm font-medium text-gray-700 mb-3">
                Products <span className="text-red-500">*</span>
                <span className="ml-2 text-xs text-gray-400 font-normal">Add one or more product lines</span>
              </p>
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Product</th>
                      <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Available</th>
                      <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide w-32">Qty to Order</th>
                    </tr>
                  </thead>
                  <tbody>
                    {availableProducts.map((p, idx) => (
                      <tr key={p.product.id} className="border-b border-gray-50">
                        <td className="px-4 py-3">
                          <input type="hidden" name={`productId_${idx}`} value={p.product.id} />
                          <p className="font-medium text-gray-900">{p.product.name}</p>
                          <p className="text-xs text-gray-400 font-mono">{p.product.sku}</p>
                        </td>
                        <td className="px-4 py-3 text-right text-green-700 font-semibold">
                          {p.available.toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <input
                            name={`quantity_${idx}`}
                            type="number"
                            min={0}
                            max={p.available}
                            defaultValue={0}
                            placeholder="0"
                            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 text-right"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-400 mt-2">Leave quantity as 0 to exclude a product from this order.</p>
            </div>

            {/* Notes */}
            <div>
              <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
                Notes <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <textarea
                id="notes"
                name="notes"
                rows={2}
                placeholder="e.g. Urgent — clinic stock depleted"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 px-4 py-2.5 bg-brand-600 text-white text-sm font-semibold rounded-lg hover:bg-brand-700 transition-colors"
              >
                Submit Order
              </button>
              <Link href="/orders" className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">
                Cancel
              </Link>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
