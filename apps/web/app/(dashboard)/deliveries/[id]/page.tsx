import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getProgrammeContext } from '@/lib/programme'

export default async function DeliveryDetailPage({ params }: { params: { id: string } }) {
  const [ctx, delivery] = await Promise.all([
    getProgrammeContext(),
    prisma.delivery.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        deliveryRef: true,
        status: true,
        programmeId: true,
        dispatchedAt: true,
        podSignedAt: true,
        podSigneeName: true,
        podNotes: true,
        order: {
          select: {
            orderRef: true,
            programmeId: true,
            createdAt: true,
            approvedAt: true,
            participant: { select: { name: true, province: true } },
          },
        },
        lines: { select: { id: true, quantityDispatched: true, product: { select: { name: true } } } },
      },
    }),
  ])

  if (!delivery) notFound()

  const deliveryProgrammeId = delivery.programmeId ?? delivery.order?.programmeId
  if (!deliveryProgrammeId || deliveryProgrammeId !== ctx.programmeId) {
    notFound()
  }

  const isPodSigned = delivery.status === 'DELIVERED'
  const totalDispatched = delivery.lines.reduce((s, l) => s + l.quantityDispatched, 0)

  // Timeline steps
  const steps = [
    {
      label: 'Order Placed',
      date: delivery.order?.createdAt ?? null,
      done: true,
    },
    {
      label: 'Approved',
      date: delivery.order?.approvedAt ?? null,
      done: !!delivery.order?.approvedAt,
    },
    {
      label: 'Dispatched',
      date: delivery.dispatchedAt ?? null,
      done: !!delivery.dispatchedAt,
    },
    {
      label: 'POD Signed',
      date: delivery.podSignedAt ?? null,
      done: isPodSigned,
    },
  ]

  return (
    <div className="max-w-2xl space-y-5">
      {/* Breadcrumb */}
      <Link href="/deliveries" className="text-xs" style={{ color: '#64748b' }}>← Deliveries</Link>

      {/* Header band */}
      <div className="bg-white rounded-xl p-5" style={{ border: '1px solid #e2e8f0' }}>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: '#94a3b8' }}>
              {delivery.order?.orderRef ?? delivery.deliveryRef.slice(0, 16)}
            </p>
            <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>
              {delivery.order?.participant?.name ?? 'Direct Delivery'}
            </h1>
            <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
              {delivery.order?.participant?.province ?? '—'} · {totalDispatched.toLocaleString()} units dispatched
            </p>
          </div>
          <div className="text-right">
            {delivery.dispatchedAt && (
              <p className="text-xs" style={{ color: '#64748b' }}>
                Dispatched {delivery.dispatchedAt.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            )}
          </div>
        </div>

        {/* Product lines */}
        <div className="mt-4 space-y-1">
          {delivery.lines.map((line) => (
            <div key={line.id} className="flex items-center justify-between">
              <span className="text-xs" style={{ color: '#475569' }}>{line.product.name}</span>
              <span className="text-xs font-mono font-semibold" style={{ color: '#0f172a' }}>{line.quantityDispatched.toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>

      {/* POD status panel */}
      <div className="bg-white rounded-xl p-5" style={{ border: '1px solid #e2e8f0' }}>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: '#94a3b8' }}>Proof of Delivery</p>
        {isPodSigned ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full" style={{ background: '#22c55e' }} />
              <span className="text-xs font-semibold" style={{ color: '#15803d' }}>POD Received</span>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-2 text-xs">
              <div>
                <p className="font-medium uppercase tracking-wide text-[10px]" style={{ color: '#94a3b8' }}>Signee</p>
                <p style={{ color: '#0f172a' }}>{delivery.podSigneeName ?? '—'}</p>
              </div>
              <div>
                <p className="font-medium uppercase tracking-wide text-[10px]" style={{ color: '#94a3b8' }}>Signed At</p>
                <p style={{ color: '#0f172a' }}>
                  {delivery.podSignedAt?.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) ?? '—'}
                </p>
              </div>
              {delivery.podNotes && (
                <div className="col-span-2">
                  <p className="font-medium uppercase tracking-wide text-[10px]" style={{ color: '#94a3b8' }}>Notes</p>
                  <p style={{ color: '#64748b' }}>{delivery.podNotes}</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full" style={{ background: '#94a3b8' }} />
            <span className="text-xs" style={{ color: '#64748b' }}>Awaiting proof of delivery</span>
          </div>
        )}
      </div>

      {/* Timeline strip */}
      <div className="bg-white rounded-xl p-5" style={{ border: '1px solid #e2e8f0' }}>
        <p className="text-[10px] font-bold uppercase tracking-widest mb-4" style={{ color: '#94a3b8' }}>Timeline</p>
        <div className="flex items-start gap-0">
          {steps.map((step, idx) => (
            <div key={step.label} className="flex-1">
              <div className="flex items-center">
                <div
                  className="w-3 h-3 rounded-full flex-shrink-0 z-10"
                  style={{ background: step.done ? '#1e6e25' : '#e2e8f0', border: '2px solid white', boxShadow: '0 0 0 1px ' + (step.done ? '#1e6e25' : '#e2e8f0') }}
                />
                {idx < steps.length - 1 && (
                  <div className="flex-1 h-0.5" style={{ background: steps[idx + 1].done ? '#1e6e25' : '#e2e8f0' }} />
                )}
              </div>
              <div className="mt-2 pr-2">
                <p className="text-[10px] font-semibold" style={{ color: step.done ? '#0f172a' : '#94a3b8' }}>{step.label}</p>
                {step.date && (
                  <p className="text-[10px] mt-0.5" style={{ color: '#94a3b8' }}>
                    {step.date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
