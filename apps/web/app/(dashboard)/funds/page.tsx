import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getProgrammeContext } from '@/lib/programme'

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  ACTIVE:    { label: 'Active',    className: 'bg-green-50 text-green-700' },
  SUSPENDED: { label: 'Suspended', className: 'bg-yellow-50 text-yellow-700' },
  CLOSED:    { label: 'Closed',    className: 'bg-gray-100 text-gray-500' },
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', ZAR: 'R', EUR: '€', GBP: '£',
}

function fmt(amount: number, currency: string) {
  const sym = CURRENCY_SYMBOLS[currency] ?? currency + ' '
  return sym + amount.toLocaleString('en-ZA', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
}

export default async function FundsPage() {
  const ctx = await getProgrammeContext()
  const funds = await prisma.fund.findMany({
    where: { programmeId: ctx.programmeId },
    include: {
      orders: {
        include: { lines: true, deliveries: { include: { lines: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  const totalCommitted = funds
    .filter((f) => f.currency === 'USD')
    .reduce((s, f) => s + f.amountCommitted, 0)

  const activeFunds = funds.filter((f) => f.status === 'ACTIVE').length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Donor Funds</h1>
          <p className="text-sm text-gray-500 mt-1">Track grant commitments and utilisation</p>
        </div>
        <Link
          href="/funds/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white text-sm font-semibold rounded-lg hover:bg-brand-700 transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          New Fund
        </Link>
      </div>

      {funds.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Total Funds</span>
            <span className="text-lg font-bold text-gray-900">{funds.length}</span>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Active</span>
            <span className="text-lg font-bold text-green-700">{activeFunds}</span>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Total Committed (USD)</span>
            <span className="text-lg font-bold text-gray-900">{fmt(totalCommitted, 'USD')}</span>
          </div>
        </div>
      )}

      {funds.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="7" width="20" height="14" rx="2" />
              <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
              <line x1="12" y1="12" x2="12" y2="16" />
              <line x1="10" y1="14" x2="14" y2="14" />
            </svg>
          </div>
          <p className="text-sm font-medium text-gray-700">No donor funds registered</p>
          <p className="text-xs text-gray-400 mt-1">Add a grant to start tracking utilisation</p>
          <Link href="/funds/new" className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition-colors">
            Register first fund
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {funds.map((fund) => {
            const totalUnitsRequested = fund.orders.reduce(
              (s, o) => s + o.lines.reduce((ls, l) => ls + l.quantityRequested, 0), 0
            )
            const totalUnitsDelivered = fund.orders.reduce((s, o) => {
              return s + o.deliveries
                .filter((d) => d.status === 'DELIVERED')
                .reduce((ds, d) => ds + d.lines.reduce((ls, l) => ls + (l.quantityReceived ?? l.quantityDispatched), 0), 0)
            }, 0)
            const style = STATUS_STYLE[fund.status] ?? STATUS_STYLE['ACTIVE']

            return (
              <div key={fund.id} className="bg-white rounded-xl border border-gray-200 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <h2 className="text-base font-semibold text-gray-900">{fund.donorName}</h2>
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${style.className}`}>
                        {style.label}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-gray-400">{fund.fundRef}</p>
                    {fund.grantRef && (
                      <p className="text-xs text-gray-500 mt-0.5">Donor ref: {fund.grantRef}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xl font-bold text-gray-900">{fmt(fund.amountCommitted, fund.currency)}</p>
                    <p className="text-xs text-gray-400">{fund.currency} committed</p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-4 pt-4 border-t border-gray-50">
                  <div className="text-center">
                    <p className="text-lg font-bold text-gray-900">{fund.orders.length}</p>
                    <p className="text-xs text-gray-500">Orders</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-blue-700">{totalUnitsRequested.toLocaleString()}</p>
                    <p className="text-xs text-gray-500">Units Ordered</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-green-700">{totalUnitsDelivered.toLocaleString()}</p>
                    <p className="text-xs text-gray-500">Units Confirmed</p>
                  </div>
                </div>

                {fund.startDate && fund.endDate && (
                  <div className="mt-3 flex items-center gap-1.5 text-xs text-gray-400">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                    {fund.startDate.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}
                    {' → '}
                    {fund.endDate.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                )}

                <div className="mt-3 flex justify-end">
                  <Link href={`/funds/${fund.id}`} className="text-xs text-brand-600 hover:underline font-medium">
                    View details →
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
