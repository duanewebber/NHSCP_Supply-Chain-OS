import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getProgrammeContext } from '@/lib/programme'

export default async function DemandWindowsPage() {
  const ctx = await getProgrammeContext()
  const windows = await prisma.demandWindow.findMany({
    where: { programmeId: ctx.programmeId },
    include: {
      declaration: { include: { product: true, supplier: true } },
      magicTokens: { select: { used: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Demand Windows</h1>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Ordering windows sent to provinces and districts</p>
        </div>
        <Link
          href="/demand-windows/new"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white"
          style={{ background: '#1e6e25' }}
        >
          + Open Window
        </Link>
      </div>

      <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
              {['Product', 'Supplier', 'Notify Level', 'Closes', 'Response', 'Status', ''].map(h => (
                <th key={h} scope="col" className="text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8', background: '#f8fafc' }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {windows.map((w, i) => {
              const total = w.magicTokens.length
              const ordered = w.magicTokens.filter(t => t.used).length
              const pct = total > 0 ? Math.round((ordered / total) * 100) : 0
              const nowOpen = w.status === 'OPEN' && new Date(w.closesAt) > new Date()
              return (
                <tr key={w.id} style={{ borderBottom: i < windows.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                  <td className="px-4 py-2.5 font-medium text-xs" style={{ color: '#1e293b' }}>{w.declaration.product.name}</td>
                  <td className="px-4 py-2.5 text-xs" style={{ color: '#64748b' }}>{w.declaration.supplier.name}</td>
                  <td className="px-4 py-2.5">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">{w.notifyLevel}</span>
                  </td>
                  <td className="px-4 py-2.5 text-xs" style={{ color: '#64748b' }}>
                    {new Date(w.closesAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 rounded-full overflow-hidden" style={{ background: '#f1f5f9' }}>
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct === 100 ? '#22c55e' : '#f59e0b' }} />
                      </div>
                      <span className="text-[10px] font-mono" style={{ color: '#475569' }}>{ordered}/{total}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      nowOpen ? 'bg-green-50 text-green-700' :
                      w.status === 'OPEN' && !nowOpen ? 'bg-amber-50 text-amber-700' :
                      w.status === 'CLOSED' ? 'bg-gray-100 text-gray-500' :
                      'bg-red-50 text-red-700'
                    }`}>
                      {w.status === 'OPEN' && !nowOpen ? 'Expired' : w.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <Link href={`/demand-windows/${w.id}`} className="text-[10px] font-medium text-blue-600">View →</Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {windows.length === 0 && (
          <div className="px-4 py-10 text-center text-sm" style={{ color: '#94a3b8' }}>
            No demand windows yet.{' '}
            <Link href="/demand-windows/new" className="text-blue-600 underline">Open the first one.</Link>
          </div>
        )}
      </div>
    </div>
  )
}
