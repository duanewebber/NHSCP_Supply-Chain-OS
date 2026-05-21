import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { declareStock } from '../actions'
import { getProgrammeId } from '@/lib/programme'

export default async function DeclareStockPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile?.supplierId) redirect('/login')

  const programmeId = getProgrammeId()

  const contractLines = await prisma.contractLine.findMany({
    where: { supplierId: profile.supplierId, programmeId },
    include: { product: true },
    orderBy: { product: { name: 'asc' } },
  })

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-6 py-4 flex items-center gap-3">
          <Link href="/supplier" className="text-gray-400 hover:text-gray-600 transition-colors">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <div>
            <p className="text-sm font-bold text-gray-900 leading-none">Declare Stock Batch</p>
            <p className="text-[10px] text-gray-400 mt-0.5">RT75-2025</p>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-8">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h1 className="text-lg font-semibold text-gray-900 mb-1">New Stock Declaration</h1>
          <p className="text-sm text-gray-500 mb-6">
            Declare a batch that is ready for or in the SABS testing pipeline.
          </p>

          <form action={declareStock} className="space-y-5">
            {/* Product */}
            <div>
              <label htmlFor="productId" className="block text-sm font-medium text-gray-700 mb-1">
                Product <span className="text-red-500">*</span>
              </label>
              <select
                id="productId"
                name="productId"
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent bg-white"
              >
                <option value="">Select a product…</option>
                {contractLines.map((cl) => (
                  <option key={cl.productId} value={cl.productId}>
                    {cl.product.name} — {cl.product.sku}
                  </option>
                ))}
              </select>
            </div>

            {/* Batch number */}
            <div>
              <label htmlFor="batchNumber" className="block text-sm font-medium text-gray-700 mb-1">
                Batch Number <span className="text-red-500">*</span>
              </label>
              <input
                id="batchNumber"
                name="batchNumber"
                type="text"
                required
                placeholder="e.g. BATCH-2025-001"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
              />
            </div>

            {/* Quantity */}
            <div>
              <label htmlFor="quantityUnits" className="block text-sm font-medium text-gray-700 mb-1">
                Quantity (units) <span className="text-red-500">*</span>
              </label>
              <input
                id="quantityUnits"
                name="quantityUnits"
                type="number"
                required
                min={1}
                placeholder="e.g. 50000"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
              />
            </div>

            {/* Pipeline stage */}
            <div>
              <label htmlFor="pipelineStatus" className="block text-sm font-medium text-gray-700 mb-1">
                Current Stage <span className="text-red-500">*</span>
              </label>
              <select
                id="pipelineStatus"
                name="pipelineStatus"
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent bg-white"
              >
                <option value="">Select stage…</option>
                <option value="SABS_QUEUE">SABS Queue — awaiting testing</option>
                <option value="SABS_PASSED_TRANSIT">SABS Passed — in transit to warehouse</option>
                <option value="IN_WAREHOUSE">In Warehouse — received at NHSCP depot</option>
              </select>
              <p className="text-xs text-gray-400 mt-1">
                Only declare batches that are in or past the SABS testing stage.
              </p>
            </div>

            {/* SABS reference (conditional) */}
            <div>
              <label htmlFor="sabsReportRef" className="block text-sm font-medium text-gray-700 mb-1">
                SABS Report Reference <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                id="sabsReportRef"
                name="sabsReportRef"
                type="text"
                placeholder="e.g. SABS-2025-RT75-0042"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
              />
            </div>

            {/* Estimated arrival */}
            <div>
              <label htmlFor="estimatedArrival" className="block text-sm font-medium text-gray-700 mb-1">
                Estimated Warehouse Arrival <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                id="estimatedArrival"
                name="estimatedArrival"
                type="date"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 px-4 py-2.5 bg-brand-600 text-white text-sm font-semibold rounded-lg hover:bg-brand-700 transition-colors"
              >
                Submit Declaration
              </button>
              <Link
                href="/supplier"
                className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
              >
                Cancel
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
