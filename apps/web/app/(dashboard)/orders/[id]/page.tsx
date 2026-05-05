import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { approveOrder, dispatchOrder } from '../actions'

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  DRAFT:               { label: 'Draft',           className: 'bg-gray-100 text-gray-600' },
  SUBMITTED:           { label: 'Submitted',       className: 'bg-blue-50 text-blue-700' },
  UNDER_REVIEW:        { label: 'Under Review',    className: 'bg-yellow-50 text-yellow-700' },
  APPROVED:            { label: 'Approved',        className: 'bg-purple-50 text-purple-700' },
  ALLOCATED:           { label: 'Allocated',       className: 'bg-indigo-50 text-indigo-700' },
  DISPATCHED:          { label: 'Dispatched',      className: 'bg-orange-50 text-orange-700' },
  PARTIALLY_DELIVERED: { label: 'Part. Delivered', className: 'bg-teal-50 text-teal-700' },
  DELIVERED:           { label: 'Delivered',       className: 'bg-green-50 text-green-700' },
  CANCELLED:           { label: 'Cancelled',       className: 'bg-red-50 text-red-600' },
}

export default async function OrderDetailPage({ params }: { params: { id: string } }) {
  const order = await prisma.order.findUnique({
    where: { id: params.id },
    include: {
      facility: { include: { district: true } },
      lines: { include: { product: true } },
      deliveries: { include: { lines: { include: { product: true } } } },
    },
  })

  if (!order) notFound()

  const style = STATUS_STYLE[order.status] ?? { label: order.status, className: 'bg-gray-100 text-gray-600' }
  const canApprove = order.status === 'SUBMITTED' || order.status === 'UNDER_REVIEW'
  const canDispatch = order.status === 'APPROVED'
  const totalRequested = order.lines.reduce((sum, l) => sum + l.quantityRequested, 0)
  const totalApproved = order.lines.reduce((sum, l) => sum + (l.quantityApproved ?? 0), 0)

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Link href="/orders" className="mt-1 text-gray-400 hover:text-gray-600 transition-colors">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-gray-900">Order Detail</h1>
            <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${style.className}`}>
              {style.label}
            </span>
          </div>
          <p className="text-xs text-gray-400 font-mono mt-1">{order.orderRef}</p>
        </div>
      </div>

      {/* Meta card */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 grid grid-cols-3 gap-6 text-sm">
        <div>
          <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Facility</p>
          <p className="font-semibold text-gray-900">{order.facility.name}</p>
          <p className="text-gray-500 text-xs">{order.facility.facilityCode} · {order.facility.district.name}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Submitted</p>
          <p className="font-medium text-gray-900">
            {order.submittedAt
              ? order.submittedAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
              : '—'}
          </p>
        </div>
        <div>
          <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Required By</p>
          <p className="font-medium text-gray-900">
            {order.requiredBy
              ? order.requiredBy.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
              : '—'}
          </p>
        </div>
        {order.notes && (
          <div className="col-span-3">
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Notes</p>
            <p className="text-gray-700">{order.notes}</p>
          </div>
        )}
      </div>

      {/* Order lines */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-900">Order Lines</h2>
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <span><span className="font-semibold text-gray-900">{totalRequested.toLocaleString()}</span> requested</span>
            {totalApproved > 0 && (
              <span><span className="font-semibold text-purple-700">{totalApproved.toLocaleString()}</span> approved</span>
            )}
          </div>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-50 bg-gray-50">
              <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Product</th>
              <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">SKU</th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Requested</th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Approved</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((line) => (
              <tr key={line.id} className="border-b border-gray-50">
                <td className="px-5 py-3 font-medium text-gray-900">{line.product.name}</td>
                <td className="px-5 py-3 text-gray-500 font-mono text-xs">{line.product.sku}</td>
                <td className="px-5 py-3 text-right text-gray-900">{line.quantityRequested.toLocaleString()}</td>
                <td className="px-5 py-3 text-right text-purple-700 font-semibold">
                  {line.quantityApproved != null ? line.quantityApproved.toLocaleString() : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Actions */}
      {(canApprove || canDispatch) && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Actions</h2>
          <div className="flex items-center gap-3">
            {canApprove && (
              <form action={approveOrder}>
                <input type="hidden" name="orderId" value={order.id} />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-purple-600 text-white text-sm font-semibold rounded-lg hover:bg-purple-700 transition-colors"
                >
                  Approve & Allocate Stock
                </button>
              </form>
            )}
            {canDispatch && (
              <form action={dispatchOrder}>
                <input type="hidden" name="orderId" value={order.id} />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-orange-500 text-white text-sm font-semibold rounded-lg hover:bg-orange-600 transition-colors"
                >
                  Dispatch to Facility
                </button>
              </form>
            )}
          </div>
          {canApprove && (
            <p className="text-xs text-gray-400 mt-3">
              Approving will allocate stock from the Midrand hub. Quantity approved = quantity requested.
            </p>
          )}
          {canDispatch && (
            <p className="text-xs text-gray-400 mt-3">
              Dispatching will create a delivery record, deduct from on-hand stock, and mark the order as dispatched.
            </p>
          )}
        </div>
      )}

      {/* Deliveries */}
      {order.deliveries.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">Deliveries</h2>
          </div>
          {order.deliveries.map((delivery) => (
            <div key={delivery.id} className="px-5 py-4 border-b border-gray-50 last:border-0">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-xs font-mono text-gray-500">{delivery.deliveryRef}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Dispatched {delivery.dispatchedAt
                      ? delivery.dispatchedAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
                      : '—'}
                  </p>
                </div>
                <span className="px-2 py-0.5 text-xs font-medium bg-orange-50 text-orange-700 rounded-full">
                  {delivery.status}
                </span>
              </div>
              <table className="w-full text-xs text-gray-600">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left pb-2 font-medium text-gray-500">Product</th>
                    <th className="text-left pb-2 font-medium text-gray-500">Batch</th>
                    <th className="text-right pb-2 font-medium text-gray-500">Dispatched</th>
                  </tr>
                </thead>
                <tbody>
                  {delivery.lines.map((dl) => (
                    <tr key={dl.id} className="border-b border-gray-50 last:border-0">
                      <td className="py-2">{dl.product.name}</td>
                      <td className="py-2 font-mono">{dl.batchNumber}</td>
                      <td className="py-2 text-right font-semibold">{dl.quantityDispatched.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
