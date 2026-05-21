import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getPppfaPoints } from '@/lib/pppfa'
import { updateSupplierCompliance } from './actions'
import type { BbbeeLevel } from '@prisma/client'

const BBBEE_LEVELS: BbbeeLevel[] = [
  'LEVEL_1', 'LEVEL_2', 'LEVEL_3', 'LEVEL_4',
  'LEVEL_5', 'LEVEL_6', 'LEVEL_7', 'LEVEL_8',
  'EME', 'QSE', 'NON_COMPLIANT',
]

const COMPLIANT_LEVELS: BbbeeLevel[] = ['LEVEL_1', 'LEVEL_2', 'LEVEL_3', 'LEVEL_4', 'EME', 'QSE']

function bbbeeBadge(level: BbbeeLevel | null) {
  if (!level) return <span style={{ color: '#94a3b8' }}>—</span>
  const colors: Record<string, { bg: string; text: string }> = {
    LEVEL_1: { bg: '#14532d', text: '#86efac' },
    LEVEL_2: { bg: '#14532d', text: '#86efac' },
    LEVEL_3: { bg: '#78350f', text: '#fcd34d' },
    LEVEL_4: { bg: '#78350f', text: '#fcd34d' },
    LEVEL_5: { bg: '#450a0a', text: '#fca5a5' },
    LEVEL_6: { bg: '#450a0a', text: '#fca5a5' },
    LEVEL_7: { bg: '#450a0a', text: '#fca5a5' },
    LEVEL_8: { bg: '#450a0a', text: '#fca5a5' },
    NON_COMPLIANT: { bg: '#450a0a', text: '#fca5a5' },
    EME: { bg: '#1e3a5f', text: '#93c5fd' },
    QSE: { bg: '#1e3a5f', text: '#93c5fd' },
  }
  const c = colors[level] ?? { bg: '#1e293b', text: '#94a3b8' }
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wider"
      style={{ background: c.bg, color: c.text }}
    >
      {level.replace('_', ' ')}
    </span>
  )
}

function expiryDisplay(date: Date | null) {
  if (!date) return <span style={{ color: '#94a3b8' }}>—</span>
  const now = new Date()
  const daysUntil = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  const expired = daysUntil < 0
  const soonExpiring = daysUntil >= 0 && daysUntil <= 60
  const color = (expired || soonExpiring) ? '#ef4444' : '#94a3b8'
  return (
    <span style={{ color }}>
      {date.toLocaleDateString('en-ZA')}
      {expired && ' (expired)'}
      {soonExpiring && !expired && ` (${daysUntil}d)`}
    </span>
  )
}

type KpiCardProps = { label: string; value: string | number; sub: string; accent: string }
function KpiCard({ label, value, sub, accent }: KpiCardProps) {
  return (
    <div className="rounded-xl p-5" style={{ background: '#ffffff', border: '1px solid #e2e8f0' }}>
      <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: '#94a3b8' }}>{label}</p>
      <p className="text-3xl font-bold" style={{ color: accent }}>{value}</p>
      <p className="text-xs mt-1" style={{ color: '#64748b' }}>{sub}</p>
    </div>
  )
}

export default async function CompliancePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })
  if (!profile || !['SUPER_ADMIN', 'NATIONAL_TREASURY_OBSERVER'].includes(profile.role)) {
    redirect('/dashboard')
  }
  const isAdmin = profile.role === 'SUPER_ADMIN'

  const suppliers = await prisma.supplier.findMany({
    where: { active: true },
    orderBy: { supplierCode: 'asc' },
  })

  const compliantCount = suppliers.filter(s => s.bbbeeLevel && COMPLIANT_LEVELS.includes(s.bbbeeLevel)).length
  const csdCount = suppliers.filter(s => s.csdNumber).length
  const totalPppfa = suppliers.reduce((sum, s) => sum + getPppfaPoints(s.bbbeeLevel), 0)
  const avgPppfa = suppliers.length > 0 ? (totalPppfa / suppliers.length).toFixed(1) : '0.0'
  const total = suppliers.length

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ color: '#0f172a' }}>Supplier Compliance</h1>
        <p className="text-sm mt-1" style={{ color: '#64748b' }}>B-BBEE status, CSD registration, and PPPFA preference points</p>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <KpiCard
          label="B-BBEE Compliant"
          value={`${compliantCount} / ${total}`}
          sub="Level ≤4, EME or QSE"
          accent="#16a34a"
        />
        <KpiCard
          label="CSD Registered"
          value={`${csdCount} / ${total}`}
          sub="Central Supplier Database"
          accent="#2563eb"
        />
        <KpiCard
          label="Avg PPPFA Points"
          value={avgPppfa}
          sub="portfolio preference score"
          accent="#7c3aed"
        />
      </div>

      {/* Table */}
      <div className="rounded-xl overflow-hidden" style={{ background: '#ffffff', border: '1px solid #e2e8f0' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>Supplier</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>CSD Number</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>B-BBEE Level</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>PPPFA Pts</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>Expiry</th>
              {isAdmin && <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {suppliers.map((supplier) => {
              const action = updateSupplierCompliance.bind(null, supplier.id)
              const pts = getPppfaPoints(supplier.bbbeeLevel)
              return (
                <tr key={supplier.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs" style={{ color: '#94a3b8' }}>{supplier.supplierCode}</span>
                    {' '}
                    <span className="font-medium" style={{ color: '#0f172a' }}>{supplier.name}</span>
                    {supplier.saLocalManufacturer && (
                      <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold" style={{ background: '#fefce8', color: '#854d0e', border: '1px solid #fde68a' }}>SA MFR</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs" style={{ color: supplier.csdNumber ? '#0f172a' : '#94a3b8' }}>
                    {supplier.csdNumber ?? '—'}
                  </td>
                  <td className="px-4 py-3">{bbbeeBadge(supplier.bbbeeLevel)}</td>
                  <td className="px-4 py-3 text-xs font-mono" style={{ color: pts > 0 ? '#0f172a' : '#94a3b8' }}>
                    {supplier.bbbeeLevel ? pts : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs">{expiryDisplay(supplier.bbbeeExpiryDate)}</td>
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <details>
                        <summary className="cursor-pointer text-xs font-medium" style={{ color: '#2563eb', listStyle: 'none' }}>
                          Edit
                        </summary>
                        <div className="mt-3 pt-3" style={{ borderTop: '1px solid #f1f5f9' }}>
                          <form action={action} className="flex flex-wrap gap-3 items-end">
                            <div>
                              <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: '#94a3b8' }}>CSD Number</label>
                              <input
                                name="csdNumber"
                                defaultValue={supplier.csdNumber ?? ''}
                                pattern="MAAA[0-9]{7}"
                                placeholder="MAAA0000000"
                                className="px-2 py-1 text-xs rounded border font-mono"
                                style={{ border: '1px solid #e2e8f0', background: '#f8fafc', color: '#0f172a', width: '130px' }}
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: '#94a3b8' }}>B-BBEE Level</label>
                              <select
                                name="bbbeeLevel"
                                defaultValue={supplier.bbbeeLevel ?? ''}
                                className="px-2 py-1 text-xs rounded border"
                                style={{ border: '1px solid #e2e8f0', background: '#f8fafc', color: '#0f172a' }}
                              >
                                <option value="">— None —</option>
                                {BBBEE_LEVELS.map(l => (
                                  <option key={l} value={l}>{l.replace('_', ' ')}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold uppercase tracking-wider mb-1" style={{ color: '#94a3b8' }}>Expiry Date</label>
                              <input
                                name="bbbeeExpiryDate"
                                type="date"
                                defaultValue={supplier.bbbeeExpiryDate
                                  ? supplier.bbbeeExpiryDate.toISOString().split('T')[0]
                                  : ''}
                                className="px-2 py-1 text-xs rounded border"
                                style={{ border: '1px solid #e2e8f0', background: '#f8fafc', color: '#0f172a' }}
                              />
                            </div>
                            <button
                              type="submit"
                              className="px-3 py-1 text-xs font-semibold rounded"
                              style={{ background: '#1e6e25', color: '#ffffff' }}
                            >
                              Save
                            </button>
                          </form>
                        </div>
                      </details>
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
