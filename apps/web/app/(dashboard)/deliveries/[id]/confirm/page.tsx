import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { confirmDelivery } from '../../actions'

export default async function ConfirmDeliveryPage({ params }: { params: { id: string } }) {
  const delivery = await prisma.delivery.findUnique({
    where: { id: params.id },
    include: {
      facility: { include: { district: true } },
      lines: { include: { product: true } },
      order: { select: { orderRef: true } },
    },
  })

  if (!delivery) notFound()
  if (delivery.status === 'DELIVERED') {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-gray-800">Already confirmed</p>
          <p className="text-xs text-gray-400 mt-1">
            Signed by {delivery.podSigneeName} on{' '}
            {delivery.podSignedAt?.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
          <Link href="/deliveries" className="mt-5 inline-block text-sm text-brand-600 hover:underline">
            ← Back to Deliveries
          </Link>
        </div>
      </div>
    )
  }

  const totalDispatched = delivery.lines.reduce((s, l) => s + l.quantityDispatched, 0)

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Link href="/deliveries" className="mt-1 text-gray-400 hover:text-gray-600 transition-colors">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Confirm Delivery Receipt</h1>
          <p className="text-xs text-gray-400 font-mono mt-1">{delivery.deliveryRef}</p>
        </div>
      </div>

      {/* Meta */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 grid grid-cols-2 gap-5 text-sm">
        <div>
          <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Facility</p>
          <p className="font-semibold text-gray-900">{delivery.facility.name}</p>
          <p className="text-gray-500 text-xs">{delivery.facility.facilityCode} · {delivery.facility.district.name}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Dispatched</p>
          <p className="font-medium text-gray-900">
            {delivery.dispatchedAt
              ? delivery.dispatchedAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
              : '—'}
          </p>
        </div>
      </div>

      {/* Confirmation form */}
      <form action={confirmDelivery} className="space-y-5">
        <input type="hidden" name="deliveryId" value={delivery.id} />

        {/* Line quantities */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Items Received</h2>
            <span className="text-xs text-gray-500">
              <span className="font-semibold text-gray-900">{totalDispatched.toLocaleString()}</span> units dispatched
            </span>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Product</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Batch</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Dispatched</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-36">Qty Received</th>
              </tr>
            </thead>
            <tbody>
              {delivery.lines.map((line) => (
                <tr key={line.id} className="border-b border-gray-50">
                  <td className="px-5 py-3">
                    <p className="font-medium text-gray-900">{line.product.name}</p>
                    <p className="text-xs text-gray-400 font-mono">{line.product.sku}</p>
                  </td>
                  <td className="px-5 py-3 text-gray-500 font-mono text-xs">{line.batchNumber}</td>
                  <td className="px-5 py-3 text-right text-gray-700">{line.quantityDispatched.toLocaleString()}</td>
                  <td className="px-5 py-3">
                    <input
                      name={`received_${line.id}`}
                      type="number"
                      min={0}
                      max={line.quantityDispatched}
                      defaultValue={line.quantityDispatched}
                      required
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 text-right"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-5 py-3 text-xs text-gray-400">
            Enter the quantity physically received. Adjust downward if any items were missing or damaged.
          </p>
        </div>

        {/* POD fields */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-gray-900">Proof of Delivery</h2>
          <div>
            <label htmlFor="podSigneeName" className="block text-sm font-medium text-gray-700 mb-1">
              Received by <span className="text-red-500">*</span>
            </label>
            <input
              id="podSigneeName"
              name="podSigneeName"
              type="text"
              required
              placeholder="Full name of person receiving delivery"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
          <div>
            <label htmlFor="podNotes" className="block text-sm font-medium text-gray-700 mb-1">
              Notes <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="podNotes"
              name="podNotes"
              rows={2}
              placeholder="e.g. 2 boxes arrived with damaged packaging — product intact"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            className="flex-1 px-4 py-2.5 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 transition-colors"
          >
            Confirm Receipt & Sign Off
          </button>
          <Link href="/deliveries" className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
