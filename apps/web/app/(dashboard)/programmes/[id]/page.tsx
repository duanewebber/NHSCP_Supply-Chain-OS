import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  DRAFT:     { label: 'Draft',     className: 'bg-gray-100 text-gray-600' },
  ACTIVE:    { label: 'Active',    className: 'bg-green-50 text-green-700' },
  SUSPENDED: { label: 'Suspended', className: 'bg-yellow-50 text-yellow-700' },
  CLOSED:    { label: 'Closed',    className: 'bg-red-50 text-red-600' },
}

export default async function ProgrammeSettingsPage({ params }: { params: { id: string } }) {
  const programme = await prisma.programme.findUnique({
    where: { id: params.id },
    include: {
      _count: {
        select: {
          orders: true,
          deliveries: true,
          demandWindows: true,
        },
      },
    },
  })

  if (!programme) notFound()

  const style = STATUS_STYLE[programme.status] ?? { label: programme.status, className: 'bg-gray-100 text-gray-600' }

  return (
    <div className="max-w-xl space-y-5">
      <div>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Programme Settings</h1>
        <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Read-only programme information</p>
      </div>

      <div className="bg-white rounded-xl p-5 space-y-4" style={{ border: '1px solid #e2e8f0' }}>
        {[
          { label: 'Programme Name', value: programme.name },
          { label: 'Short Name', value: programme.shortName ?? '—' },
          { label: 'Contract Ref', value: programme.contractRef },
          { label: 'Sector', value: programme.sector },
          { label: 'Country', value: programme.country },
          { label: 'Currency', value: programme.currency },
          {
            label: 'Contract Period',
            value: [
              programme.contractStart?.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }),
              programme.contractEnd?.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }),
            ].filter(Boolean).join(' → ') || '—',
          },
          {
            label: 'Created',
            value: programme.createdAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }),
          },
          { label: 'Manager Phone (WhatsApp alerts)', value: programme.managerPhone ?? '—' },
        ].map(({ label, value }) => (
          <div key={label} className="flex items-start justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#94a3b8' }}>{label}</p>
            <p className="text-xs text-right" style={{ color: '#1e293b', maxWidth: '60%' }}>{value}</p>
          </div>
        ))}

        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#94a3b8' }}>Status</p>
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${style.className}`}>{style.label}</span>
        </div>
      </div>

      {/* Usage counts */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Orders', value: programme._count.orders },
          { label: 'Deliveries', value: programme._count.deliveries },
          { label: 'Demand Windows', value: programme._count.demandWindows },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white rounded-xl p-4 text-center" style={{ border: '1px solid #e2e8f0' }}>
            <p className="text-2xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.03em' }}>{value}</p>
            <p className="text-[10px] font-semibold uppercase tracking-widest mt-0.5" style={{ color: '#94a3b8' }}>{label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
