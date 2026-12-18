import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getProgrammeContext } from '@/lib/programme'

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  PENDING:    { label: 'Pending',     className: 'bg-gray-100 text-gray-600' },
  DISPATCHED: { label: 'Dispatched',  className: 'bg-orange-50 text-orange-700' },
  IN_TRANSIT: { label: 'In Transit',  className: 'bg-blue-50 text-blue-700' },
  ARRIVED:    { label: 'Arrived',     className: 'bg-yellow-50 text-yellow-700' },
  DELIVERED:  { label: 'Delivered',   className: 'bg-green-50 text-green-700' },
  FAILED:     { label: 'Failed',      className: 'bg-red-50 text-red-600' },
  RETURNED:   { label: 'Returned',    className: 'bg-gray-100 text-gray-600' },
}

export default async function DeliveriesPage() {
  const ctx = await getProgrammeContext()
  const deliveries = await prisma.delivery.findMany({
    where: { programmeId: ctx.programmeId },
    include: {
      facility: { include: { district: true } },
      lines: true,
      order: { select: { orderRef: true } },
    },
    orderBy: { dispatchedAt: 'desc' },
  })

  const awaitingConfirmation = deliveries.filter((d) => d.status === 'DISPATCHED' || d.status === 'IN_TRANSIT' || d.status === 'ARRIVED').length
  const delivered = deliveries.filter((d) => d.status === 'DELIVERED').length

  const dispatchedCount = deliveries.filter((d) => d.status === 'DISPATCHED').length
  const inTransitCount = deliveries.filter((d) => d.status === 'IN_TRANSIT').length
  const arrivedCount = deliveries.filter((d) => d.status === 'ARRIVED').length
  const failedCount = deliveries.filter((d) => d.status === 'FAILED').length

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Deliveries</h1>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Track stock from dispatch to facility confirmation</p>
        </div>
      </div>

      {deliveries.length > 0 && (
        <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
          <div className="grid grid-cols-6 divide-x" style={{ borderColor: '#f1f5f9' }}>
            {[
              { label: 'Total', value: deliveries.length, color: '#0f172a' },
              { label: 'Dispatched', value: dispatchedCount, color: '#f97316' },
              { label: 'In Transit', value: inTransitCount, color: '#3b82f6' },
              { label: 'Arrived', value: arrivedCount, color: '#f59e0b' },
              { label: 'Confirmed', value: delivered, color: '#22c55e' },
              { label: 'Failed', value: failedCount, color: '#ef4444' },
            ].map(({ label, value, color }) => (
              <div key={label} className="px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{label}</p>
                <p className="text-xl font-bold mt-0.5" style={{ color, letterSpacing: '-0.03em' }}>{value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {deliveries.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1" y="3" width="15" height="13" rx="1" />
              <path d="M16 8h4l3 5v3h-7V8z" />
              <circle cx="5.5" cy="18.5" r="2.5" />
              <circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
          </div>
          <p className="text-sm font-medium text-gray-700">No deliveries yet</p>
          <p className="text-xs text-gray-400 mt-1">Dispatch an approved order to create a delivery</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Delivery Ref</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Facility</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">District</th>
                <th className="text-center px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Lines</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Dispatched</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {deliveries.map((delivery) => {
                const style = STATUS_STYLE[delivery.status] ?? { label: delivery.status, className: 'bg-gray-100 text-gray-600' }
                const canConfirm = delivery.status === 'DISPATCHED' || delivery.status === 'IN_TRANSIT' || delivery.status === 'ARRIVED'
                return (
                  <tr key={delivery.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-2 font-mono text-xs text-gray-600">
                      <Link href={`/deliveries/${delivery.id}`} className="hover:text-blue-600 transition-colors">
                        {delivery.deliveryRef.slice(0, 12)}…
                      </Link>
                    </td>
                    <td className="px-5 py-2 font-medium text-xs text-gray-900">{delivery.facility.name}</td>
                    <td className="px-5 py-2 text-xs text-gray-500">{delivery.facility.district.name}</td>
                    <td className="px-5 py-2 text-center text-xs text-gray-700">{delivery.lines.length}</td>
                    <td className="px-5 py-2">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${style.className}`}>
                        {style.label}
                      </span>
                    </td>
                    <td className="px-5 py-2 text-gray-400 text-xs">
                      {delivery.dispatchedAt
                        ? delivery.dispatchedAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
                        : '—'}
                    </td>
                    <td className="px-5 py-2 text-right">
                      {canConfirm ? (
                        <Link
                          href={`/deliveries/${delivery.id}/confirm`}
                          className="inline-flex items-center gap-1 px-3 py-1 bg-green-600 text-white text-xs font-semibold rounded-lg hover:bg-green-700 transition-colors"
                        >
                          Confirm Receipt →
                        </Link>
                      ) : (
                        <span className="text-xs text-gray-400">
                          {delivery.podSignedAt
                            ? `Confirmed ${delivery.podSignedAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}`
                            : '—'}
                        </span>
                      )}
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
