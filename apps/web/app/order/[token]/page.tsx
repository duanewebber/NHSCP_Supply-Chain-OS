import { prisma } from '@/lib/prisma'
import { isTokenValid } from '@/lib/tokens'
import { submitOrder } from './actions'

export default async function MagicOrderPage({ params }: { params: { token: string } }) {
  const magicToken = await prisma.magicToken.findUnique({
    where: { token: params.token },
    include: {
      participant: true,
      demandWindow: {
        include: {
          declaration: { include: { product: true } },
        },
      },
    },
  })

  if (!magicToken || magicToken.type !== 'ORDER') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#f8fafc' }}>
        <div className="w-full max-w-md text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-red-100 mb-6">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Invalid Order Link</h1>
          <p className="text-sm text-gray-500 mb-6">This ordering link is not recognised. It may have been copied incorrectly or removed.</p>
          <p className="text-xs text-gray-400">NHSCP · RT75-2025 · Batho Pele Group</p>
        </div>
      </div>
    )
  }

  const valid = isTokenValid(magicToken)
  const windowOpen = magicToken.demandWindow?.status === 'OPEN' && new Date(magicToken.demandWindow.closesAt) > new Date()
  const product = magicToken.demandWindow?.declaration.product
  const available = magicToken.demandWindow?.totalAvailable ?? 0
  const closesAt = magicToken.demandWindow?.closesAt

  const submitWithToken = submitOrder.bind(null, params.token)

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#f8fafc' }}>
      <div className="w-full max-w-md">
        {/* Brand header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ background: '#1e6e25' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
          </div>
          <h1 className="text-lg font-bold" style={{ color: '#0f172a' }}>NHSCP Stock Order</h1>
          <p className="text-xs mt-1" style={{ color: '#64748b' }}>
            RT75-2025 · {magicToken.participant?.name}
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-6" style={{ border: '1px solid #e2e8f0' }}>
          {/* Expired / used */}
          {!valid && (
            <div className="text-center py-6">
              <div className="text-4xl mb-3" aria-hidden="true">{magicToken.used ? '✅' : '⏰'}</div>
              <h2 className="font-semibold text-sm" style={{ color: '#0f172a' }}>
                {magicToken.used ? 'Order already placed' : 'This link has expired'}
              </h2>
              <p className="text-xs mt-2" style={{ color: '#64748b' }}>
                {magicToken.used
                  ? 'Your order has been recorded. Contact Batho Pele Group to amend it.'
                  : 'The ordering window for this stock has closed. Contact Batho Pele Group for assistance.'}
              </p>
            </div>
          )}

          {/* Window closed by admin */}
          {!windowOpen && valid && (
            <div className="text-center py-6">
              <div className="text-4xl mb-3" aria-hidden="true">🔒</div>
              <h2 className="font-semibold text-sm" style={{ color: '#0f172a' }}>Window closed</h2>
              <p className="text-xs mt-2" style={{ color: '#64748b' }}>
                This ordering window has been closed by the programme operator.
              </p>
            </div>
          )}

          {/* Active form */}
          {valid && windowOpen && product && (
            <form action={submitWithToken} className="space-y-5">
              {/* Stock info */}
              <div className="rounded-xl p-4" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: '#4ade80' }}>Available Stock</p>
                <p className="text-base font-bold" style={{ color: '#0f172a' }}>{product.name}</p>
                <p className="text-xs mt-1" style={{ color: '#475569' }}>
                  {available.toLocaleString()} units available
                </p>
                {closesAt && (
                  <p className="text-xs mt-1 font-semibold" style={{ color: '#dc2626' }}>
                    Order by:{' '}
                    {new Date(closesAt).toLocaleString('en-ZA', {
                      timeZone: 'Africa/Johannesburg',
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </p>
                )}
              </div>

              {/* Quantity */}
              <div>
                <label className="block text-sm font-semibold mb-2" style={{ color: '#374151' }}>
                  Quantity needed (units) *
                </label>
                <input
                  name="quantity"
                  type="number"
                  required
                  min={1}
                  max={available}
                  placeholder="e.g. 50000"
                  className="w-full px-4 py-3 text-lg font-bold border-2 rounded-xl focus:outline-none focus:border-green-500"
                  style={{ borderColor: '#d1d5db', color: '#0f172a' }}
                />
                <p className="text-[10px] mt-1" style={{ color: '#94a3b8' }}>
                  Maximum: {available.toLocaleString()} units
                </p>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>
                  Notes (optional)
                </label>
                <textarea
                  name="notes"
                  rows={2}
                  placeholder="Delivery instructions, special requirements…"
                  className="w-full px-3 py-2 text-sm border rounded-xl focus:outline-none"
                  style={{ borderColor: '#d1d5db' }}
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 text-sm font-bold rounded-xl text-white"
                style={{ background: '#1e6e25' }}
              >
                Place Order →
              </button>

              <p className="text-[10px] text-center" style={{ color: '#94a3b8' }}>
                This link is unique to {magicToken.participant?.name}. No login required.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
