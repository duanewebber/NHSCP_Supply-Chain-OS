import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getProgrammeId } from '@/lib/programme'

export default async function SupplierPortalPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile?.supplierId) redirect('/login')

  const programmeId = getProgrammeId()

  const [supplier, contractLines, declarations] = await Promise.all([
    prisma.supplier.findUnique({ where: { id: profile.supplierId } }),
    prisma.contractLine.findMany({
      where: { supplierId: profile.supplierId, programmeId },
      include: { product: true },
      orderBy: { product: { name: 'asc' } },
    }),
    prisma.supplierStockDeclaration.findMany({
      where: { supplierId: profile.supplierId, programmeId },
      include: { product: true },
      orderBy: { declaredAt: 'desc' },
      take: 10,
    }),
  ])

  const totalDeclared = declarations.reduce((sum: number, d) => sum + d.quantityUnits, 0)

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900 leading-none">NHSCP Supplier Portal</p>
              <p className="text-[10px] text-gray-400 mt-0.5">RT75-2025</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500">{supplier?.name}</span>
            <span className="px-2 py-0.5 text-xs font-medium bg-brand-50 text-brand-700 rounded-full">
              {supplier?.supplierCode}
            </span>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">

        {/* KPI strip */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Contract Lines</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{contractLines.length}</p>
            <p className="text-xs text-gray-400 mt-1">RT75-2025 products</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Declarations</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{declarations.length}</p>
            <p className="text-xs text-gray-400 mt-1">recent batches</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Units Declared</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{totalDeclared.toLocaleString()}</p>
            <p className="text-xs text-gray-400 mt-1">across all batches</p>
          </div>
        </div>

        {/* Declare CTA */}
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Your Contract Lines</h2>
          <Link
            href="/supplier/declare"
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Declare Stock
          </Link>
        </div>

        {/* Contract lines table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Product</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">SKU</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Unit Price</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Allocated Qty</th>
              </tr>
            </thead>
            <tbody>
              {contractLines.map((cl) => (
                <tr key={cl.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-3 font-medium text-gray-900">{cl.product.name}</td>
                  <td className="px-5 py-3 text-gray-500 font-mono text-xs">{cl.product.sku}</td>
                  <td className="px-5 py-3 text-right text-gray-900">
                    R {Number(cl.unitPriceZar).toFixed(4)}
                  </td>
                  <td className="px-5 py-3 text-right text-gray-500">
                    {cl.allocatedQty?.toLocaleString() ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Recent declarations */}
        {declarations.length > 0 && (
          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Declarations</h2>
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Batch</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Product</th>
                    <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Qty</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Stage</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Declared</th>
                  </tr>
                </thead>
                <tbody>
                  {declarations.map((d) => (
                    <tr key={d.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-3 font-mono text-xs text-gray-600">{d.batchNumber}</td>
                      <td className="px-5 py-3 text-gray-900">{d.product.name}</td>
                      <td className="px-5 py-3 text-right font-medium text-gray-900">{d.quantityUnits.toLocaleString()}</td>
                      <td className="px-5 py-3">
                        <PipelineStatusBadge status={d.pipelineStatus} />
                      </td>
                      <td className="px-5 py-3 text-gray-400 text-xs">
                        {new Date(d.declaredAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function PipelineStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    SABS_QUEUE:          { label: 'SABS Queue',     className: 'bg-yellow-50 text-yellow-700' },
    SABS_PASSED_TRANSIT: { label: 'In Transit',     className: 'bg-blue-50 text-blue-700' },
    IN_WAREHOUSE:        { label: 'In Warehouse',   className: 'bg-indigo-50 text-indigo-700' },
    ALLOCATED:           { label: 'Allocated',      className: 'bg-purple-50 text-purple-700' },
    DISPATCHED:          { label: 'Dispatched',     className: 'bg-green-50 text-green-700' },
  }
  const { label, className } = map[status] ?? { label: status, className: 'bg-gray-50 text-gray-600' }
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${className}`}>
      {label}
    </span>
  )
}
