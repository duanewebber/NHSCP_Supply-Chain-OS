import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { isTokenValid } from '@/lib/tokens'
import { submitPod } from './actions'

export default async function PodPage({ params }: { params: { token: string } }) {
  const magicToken = await prisma.magicToken.findUnique({
    where: { token: params.token },
    include: {
      delivery: {
        include: {
          lines: { include: { product: true } },
          facility: true,
        },
      },
    },
  })

  if (!magicToken || magicToken.type !== 'POD') notFound()

  const valid = isTokenValid(magicToken)
  const delivery = magicToken.delivery
  const totalDispatched = delivery?.lines.reduce((s, l) => s + l.quantityDispatched, 0) ?? 0

  const submitWithToken = submitPod.bind(null, params.token)

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#f8fafc' }}>
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ background: '#0f172a' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h1 className="text-lg font-bold" style={{ color: '#0f172a' }}>Confirm Delivery</h1>
          <p className="text-xs mt-1" style={{ color: '#64748b' }}>Proof of Delivery · NHSCP RT75-2025</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-6" style={{ border: '1px solid #e2e8f0' }}>
          {!valid && (
            <div className="text-center py-6">
              <div className="text-4xl mb-3" aria-hidden="true">{magicToken.used ? '✅' : '⏰'}</div>
              <h2 className="font-semibold text-sm" style={{ color: '#0f172a' }}>
                {magicToken.used ? 'Already confirmed' : 'Link expired'}
              </h2>
              <p className="text-xs mt-2" style={{ color: '#64748b' }}>
                {magicToken.used
                  ? 'This delivery has already been confirmed. Thank you.'
                  : 'This POD link has expired. Please contact Batho Pele Group.'}
              </p>
            </div>
          )}

          {valid && delivery && (
            <form action={submitWithToken} className="space-y-5">
              {/* Delivery summary */}
              <div className="rounded-xl p-4" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: '#94a3b8' }}>Delivery Details</p>
                {delivery.facility && (
                  <p className="text-xs font-semibold" style={{ color: '#0f172a' }}>{delivery.facility.name}</p>
                )}
                {delivery.lines.map(l => (
                  <div key={l.id} className="flex justify-between mt-1">
                    <span className="text-xs" style={{ color: '#64748b' }}>{l.product.name}</span>
                    <span className="text-xs font-semibold font-mono" style={{ color: '#0f172a' }}>{l.quantityDispatched.toLocaleString()} units</span>
                  </div>
                ))}
                <p className="text-[10px] font-semibold mt-2 pt-2" style={{ color: '#475569', borderTop: '1px solid #e2e8f0' }}>
                  Total dispatched: {totalDispatched.toLocaleString()} units
                </p>
              </div>

              {/* Quantity received */}
              <div>
                <label className="block text-sm font-semibold mb-2" style={{ color: '#374151' }}>
                  Quantity received (units) *
                </label>
                <input
                  name="quantityReceived"
                  type="number"
                  required
                  min={0}
                  defaultValue={totalDispatched}
                  className="w-full px-4 py-3 text-lg font-bold border-2 rounded-xl focus:outline-none"
                  style={{ borderColor: '#d1d5db', color: '#0f172a' }}
                />
              </div>

              {/* Condition */}
              <div>
                <label className="block text-sm font-semibold mb-2" style={{ color: '#374151' }}>Stock Condition *</label>
                <select name="condition" required className="w-full px-3 py-2.5 text-sm border-2 rounded-xl" style={{ borderColor: '#d1d5db' }}>
                  <option value="Good">Good — all units intact</option>
                  <option value="Minor damage">Minor damage — mostly usable</option>
                  <option value="Significant damage">Significant damage — units affected</option>
                </select>
              </div>

              {/* Signee */}
              <div>
                <label className="block text-sm font-semibold mb-2" style={{ color: '#374151' }}>Your Name (receiver) *</label>
                <input
                  name="signeeName"
                  type="text"
                  required
                  placeholder="Full name of person receiving"
                  className="w-full px-3 py-2.5 text-sm border-2 rounded-xl focus:outline-none"
                  style={{ borderColor: '#d1d5db' }}
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>Notes (optional)</label>
                <textarea
                  name="podNotes"
                  rows={2}
                  placeholder="Any issues or comments…"
                  className="w-full px-3 py-2 text-sm border rounded-xl"
                  style={{ borderColor: '#d1d5db' }}
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 text-sm font-bold rounded-xl text-white"
                style={{ background: '#0f172a' }}
              >
                Confirm Receipt →
              </button>

              <p className="text-[10px] text-center" style={{ color: '#94a3b8' }}>
                By submitting you confirm receipt of the above stock on behalf of your facility.
              </p>
            </form>
          )}

          {valid && !delivery && (
            <div className="text-center py-6">
              <p className="text-sm text-gray-500">Delivery details not found. Contact Batho Pele Group.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
