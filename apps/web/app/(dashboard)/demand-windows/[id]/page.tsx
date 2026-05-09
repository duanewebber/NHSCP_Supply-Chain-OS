import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { closeDemandWindow } from '../actions'

export const revalidate = 60 // ISR — refresh response rate every minute

export default async function DemandWindowDetailPage({ params }: { params: { id: string } }) {
  const dw = await prisma.demandWindow.findUnique({
    where: { id: params.id },
    include: {
      declaration: { include: { product: true, supplier: true } },
      magicTokens: {
        include: {
          participant: true,
          order: { select: { id: true, orderRef: true, status: true, lines: { select: { quantityRequested: true } } } },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  })

  if (!dw) notFound()

  const total = dw.magicTokens.length
  const ordered = dw.magicTokens.filter(t => t.used).length
  const pct = total > 0 ? Math.round((ordered / total) * 100) : 0
  const totalUnitsRequested = dw.magicTokens
    .filter(t => t.order)
    .reduce((sum, t) => sum + (t.order?.lines.reduce((s, l) => s + l.quantityRequested, 0) ?? 0), 0)
  const isOpen = dw.status === 'OPEN' && new Date(dw.closesAt) > new Date()

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <Link href="/demand-windows" className="text-xs mb-1 inline-block" style={{ color: '#64748b' }}>← Demand Windows</Link>
          <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>
            {dw.declaration.product.name}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
            {dw.declaration.supplier.name} · {dw.totalAvailable.toLocaleString()} units available
          </p>
        </div>
        {isOpen && (
          <form action={closeDemandWindow}>
            <input type="hidden" name="id" value={dw.id} />
            <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded-lg" style={{ background: '#fee2e2', color: '#dc2626' }}>
              Close Window
            </button>
          </form>
        )}
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'Participants Notified', value: total },
          { label: 'Orders Placed', value: ordered },
          { label: 'Response Rate', value: `${pct}%` },
          { label: 'Units Requested', value: totalUnitsRequested.toLocaleString() },
        ].map(k => (
          <div key={k.label} className="bg-white rounded-xl p-4" style={{ border: '1px solid #e2e8f0' }}>
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: '#94a3b8' }}>{k.label}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: '#0f172a' }}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Meta */}
      <div className="bg-white rounded-xl p-5" style={{ border: '1px solid #e2e8f0' }}>
        <div className="grid grid-cols-3 gap-4 text-xs">
          <div>
            <p className="font-medium uppercase tracking-wide mb-0.5" style={{ color: '#94a3b8' }}>Status</p>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              isOpen ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'
            }`}>{isOpen ? 'OPEN' : dw.status}</span>
          </div>
          <div>
            <p className="font-medium uppercase tracking-wide mb-0.5" style={{ color: '#94a3b8' }}>Notify Level</p>
            <p style={{ color: '#0f172a' }}>{dw.notifyLevel}</p>
          </div>
          <div>
            <p className="font-medium uppercase tracking-wide mb-0.5" style={{ color: '#94a3b8' }}>Deadline</p>
            <p style={{ color: '#0f172a' }}>
              {new Date(dw.closesAt).toLocaleString('en-ZA', {
                timeZone: 'Africa/Johannesburg',
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </p>
          </div>
        </div>
        {(() => {
          // Strip internal __ALLOC__ sentinel before displaying user-facing notes
          const visibleNotes = dw.notes?.split('\n').filter(l => !l.startsWith('__ALLOC__')).join('\n').trim()
          return visibleNotes ? (
            <p className="text-xs mt-3 pt-3" style={{ color: '#64748b', borderTop: '1px solid #f1f5f9' }}>{visibleNotes}</p>
          ) : null
        })()}
      </div>

      {/* Participant response table */}
      <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
        <div className="px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
          <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>Participant Responses</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
              {['Participant', 'Type', 'Province', 'Response', 'Units', 'Order'].map(h => (
                <th key={h} scope="col" className="text-left px-4 py-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8', background: '#f8fafc' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dw.magicTokens.map((t, i) => {
              const units = t.order?.lines.reduce((s, l) => s + l.quantityRequested, 0) ?? 0
              return (
                <tr key={t.id} style={{ borderBottom: i < dw.magicTokens.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                  <td className="px-4 py-2.5 font-medium text-xs" style={{ color: '#1e293b' }}>{t.participant?.name ?? '—'}</td>
                  <td className="px-4 py-2.5">
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${t.participant?.type === 'PROVINCE' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'}`}>
                      {t.participant?.type ?? '—'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs" style={{ color: '#64748b' }}>{t.participant?.province ?? '—'}</td>
                  <td className="px-4 py-2.5">
                    {t.used ? (
                      <span className="text-[10px] font-semibold text-green-700">✓ Ordered</span>
                    ) : (
                      <span className="text-[10px] text-gray-400">Pending</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs font-mono" style={{ color: t.used ? '#0f172a' : '#94a3b8' }}>
                    {t.used ? units.toLocaleString() : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    {t.order ? (
                      <Link href={`/orders/${t.order.id}`} className="text-blue-600 font-mono text-[10px]">
                        {t.order.orderRef.slice(0, 12)}…
                      </Link>
                    ) : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
