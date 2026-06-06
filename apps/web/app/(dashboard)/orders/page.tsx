import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getProgrammeContext } from '@/lib/programme'
import { approveOrder } from './actions'

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  DRAFT:               { label: 'Draft',              className: 'bg-gray-100 text-gray-600' },
  SUBMITTED:           { label: 'Submitted',          className: 'bg-blue-50 text-blue-700' },
  UNDER_REVIEW:        { label: 'Under Review',       className: 'bg-yellow-50 text-yellow-700' },
  APPROVED:            { label: 'Approved',           className: 'bg-purple-50 text-purple-700' },
  ALLOCATED:           { label: 'Allocated',          className: 'bg-indigo-50 text-indigo-700' },
  DISPATCHED:          { label: 'Dispatched',         className: 'bg-orange-50 text-orange-700' },
  PARTIALLY_DELIVERED: { label: 'Part. Delivered',    className: 'bg-teal-50 text-teal-700' },
  DELIVERED:           { label: 'Delivered',          className: 'bg-green-50 text-green-700' },
  CANCELLED:           { label: 'Cancelled',          className: 'bg-red-50 text-red-600' },
}

export default async function OrdersPage() {
  const ctx = await getProgrammeContext()

  const [orders, counts] = await Promise.all([
    prisma.order.findMany({
      where: { programmeId: ctx.programmeId },
      include: {
        facility: { include: { district: true } },
        lines: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.order.groupBy({
      by: ['status'],
      where: { programmeId: ctx.programmeId },
      _count: { id: true },
    }),
  ])

  const statusCounts = Object.fromEntries(counts.map((c) => [c.status, c._count.id]))
  const pendingApproval = (statusCounts['SUBMITTED'] ?? 0) + (statusCounts['UNDER_REVIEW'] ?? 0)

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Orders</h1>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>RT75-2025 facility replenishment orders</p>
        </div>
        <Link href="/orders/new" className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-semibold rounded-lg text-white transition-colors" style={{ background: '#1e6e25' }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          New Order
        </Link>
      </div>

      {/* Compact stat bar */}
      {orders.length > 0 && (
        <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
          <div className="grid grid-cols-7 divide-x" style={{ borderColor: '#f1f5f9' }}>
            {[
              { label: 'Total', value: orders.length, color: '#0f172a' },
              { label: 'Draft', value: statusCounts['DRAFT'] ?? 0, color: '#94a3b8' },
              { label: 'Submitted', value: statusCounts['SUBMITTED'] ?? 0, color: '#3b82f6' },
              { label: 'Under Review', value: statusCounts['UNDER_REVIEW'] ?? 0, color: '#f59e0b' },
              { label: 'Approved', value: statusCounts['APPROVED'] ?? 0, color: '#8b5cf6' },
              { label: 'Dispatched', value: statusCounts['DISPATCHED'] ?? 0, color: '#f97316' },
              { label: 'Delivered', value: statusCounts['DELIVERED'] ?? 0, color: '#22c55e' },
            ].map(({ label, value, color }) => (
              <div key={label} className="px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{label}</p>
                <p className="text-xl font-bold mt-0.5" style={{ color, letterSpacing: '-0.03em' }}>{value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Orders table */}
      {orders.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
              <rect x="9" y="3" width="6" height="4" rx="1" />
            </svg>
          </div>
          <p className="text-sm font-medium text-gray-700">No orders yet</p>
          <p className="text-xs text-gray-400 mt-1">Create the first order to begin replenishing facilities</p>
          <Link href="/orders/new" className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition-colors">
            Create first order
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Order Ref</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Facility</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">District</th>
                <th className="text-center px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Lines</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Submitted</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Required By</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const style = STATUS_STYLE[order.status] ?? { label: order.status, className: 'bg-gray-100 text-gray-600' }
                return (
                  <tr key={order.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-2 font-mono text-xs text-gray-600">{order.orderRef.slice(0, 12)}…</td>
                    <td className="px-5 py-2 font-medium text-xs text-gray-900">{order.facility.name}</td>
                    <td className="px-5 py-2 text-xs text-gray-500">{order.facility.district.name}</td>
                    <td className="px-5 py-2 text-center text-xs text-gray-700">{order.lines.length}</td>
                    <td className="px-5 py-2">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${style.className}`}>
                        {style.label}
                      </span>
                    </td>
                    <td className="px-5 py-2 text-gray-400 text-xs">
                      {order.submittedAt
                        ? order.submittedAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
                        : '—'}
                    </td>
                    <td className="px-5 py-2 text-gray-400 text-xs">
                      {order.requiredBy
                        ? order.requiredBy.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
                        : '—'}
                    </td>
                    <td className="px-5 py-2 text-right">
                      <div className="inline-flex items-center gap-3">
                        {order.status === 'SUBMITTED' && (
                          <form action={approveOrder}>
                            <input type="hidden" name="orderId" value={order.id} />
                            <button
                              type="submit"
                              className="text-xs font-semibold px-2 py-0.5 rounded-full bg-green-50 text-green-700 hover:bg-green-100 transition-colors border border-green-200"
                            >
                              Quick Approve
                            </button>
                          </form>
                        )}
                        <Link href={`/orders/${order.id}`} className="text-xs text-brand-600 hover:underline font-medium">
                          View →
                        </Link>
                      </div>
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
