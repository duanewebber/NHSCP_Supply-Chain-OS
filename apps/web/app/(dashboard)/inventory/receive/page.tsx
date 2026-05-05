import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { receiveStock } from '../actions'

export default async function ReceiveStockPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [declarations, warehouses] = await Promise.all([
    // Only show declarations that haven't been received yet
    prisma.supplierStockDeclaration.findMany({
      where: {
        pipelineStatus: { in: ['SABS_QUEUE', 'SABS_PASSED_TRANSIT', 'IN_WAREHOUSE'] },
        // Exclude if a StockLevel already exists for this batch
        NOT: {
          batchNumber: {
            in: (await prisma.stockLevel.findMany({ select: { batchNumber: true } })).map(s => s.batchNumber),
          },
        },
      },
      include: { product: true, supplier: true },
      orderBy: { declaredAt: 'desc' },
    }),
    prisma.warehouse.findMany({
      where: { active: true },
      include: { province: true },
      orderBy: { code: 'asc' },
    }),
  ])

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <Link href="/inventory" className="text-gray-400 hover:text-gray-600 transition-colors">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Receive Stock</h1>
          <p className="text-sm text-gray-500 mt-0.5">Record a batch as physically received at a warehouse hub</p>
        </div>
      </div>

      {declarations.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-4">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <p className="text-sm font-medium text-gray-700">All declared batches have been received</p>
          <p className="text-xs text-gray-400 mt-1">New declarations will appear here once suppliers submit them</p>
          <Link href="/inventory" className="mt-4 inline-block text-sm text-brand-600 hover:underline">
            Back to Inventory
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-1">New Goods Received Note</h2>
          <p className="text-sm text-gray-500 mb-6">
            Select the batch being received, confirm quantity and expiry, then record it.
          </p>

          <form action={receiveStock} className="space-y-5">

            {/* Declaration */}
            <div>
              <label htmlFor="declarationId" className="block text-sm font-medium text-gray-700 mb-1">
                Supplier Declaration <span className="text-red-500">*</span>
              </label>
              <select
                id="declarationId"
                name="declarationId"
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
              >
                <option value="">Select a batch…</option>
                {declarations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.batchNumber} — {d.product.name} ({d.quantityUnits.toLocaleString()} units) · {d.supplier.name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-400 mt-1">
                Only declarations not yet received are shown.
              </p>
            </div>

            {/* Warehouse */}
            <div>
              <label htmlFor="warehouseId" className="block text-sm font-medium text-gray-700 mb-1">
                Receiving Warehouse <span className="text-red-500">*</span>
              </label>
              <select
                id="warehouseId"
                name="warehouseId"
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
              >
                <option value="">Select warehouse…</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.province.name})
                  </option>
                ))}
              </select>
              {warehouses.length === 0 && (
                <p className="text-xs text-amber-600 mt-1">No active warehouses. Activate a hub first.</p>
              )}
            </div>

            {/* Quantity received */}
            <div>
              <label htmlFor="quantityReceived" className="block text-sm font-medium text-gray-700 mb-1">
                Quantity Received (units) <span className="text-red-500">*</span>
              </label>
              <input
                id="quantityReceived"
                name="quantityReceived"
                type="number"
                required
                min={1}
                placeholder="e.g. 75000"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
              <p className="text-xs text-gray-400 mt-1">
                May differ from declared quantity after physical count or QC rejection.
              </p>
            </div>

            {/* Expiry date */}
            <div>
              <label htmlFor="expiryDate" className="block text-sm font-medium text-gray-700 mb-1">
                Batch Expiry Date <span className="text-red-500">*</span>
              </label>
              <input
                id="expiryDate"
                name="expiryDate"
                type="date"
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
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
                placeholder="e.g. 500 units rejected on QC — short-shipped"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 px-4 py-2.5 bg-brand-600 text-white text-sm font-semibold rounded-lg hover:bg-brand-700 transition-colors"
              >
                Record Receipt
              </button>
              <Link
                href="/inventory"
                className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
              >
                Cancel
              </Link>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
