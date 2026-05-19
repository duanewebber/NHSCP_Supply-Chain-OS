import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { addUserToProgramme, removeUserFromProgramme } from './actions'

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  DRAFT:     { label: 'Draft',     className: 'bg-gray-100 text-gray-600' },
  ACTIVE:    { label: 'Active',    className: 'bg-green-50 text-green-700' },
  SUSPENDED: { label: 'Suspended', className: 'bg-yellow-50 text-yellow-700' },
  CLOSED:    { label: 'Closed',    className: 'bg-red-50 text-red-600' },
}

export default async function ProgrammeSettingsPage({ params }: { params: { id: string } }) {
  const [programme, accessRows] = await Promise.all([
    prisma.programme.findUnique({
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
    }),
    prisma.userProgrammeAccess.findMany({
      where: { programmeId: params.id },
      orderBy: { createdAt: 'asc' },
    }),
  ])

  if (!programme) notFound()

  // Fetch user profiles for the access rows
  const userIds = accessRows.map((r) => r.userId)
  const userProfiles = userIds.length > 0
    ? await prisma.userProfile.findMany({
        where: { id: { in: userIds } },
        select: { id: true, email: true, name: true, role: true },
      })
    : []
  const userMap = Object.fromEntries(userProfiles.map((u) => [u.id, u]))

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

      {/* Programme Users */}
      <div
        style={{
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '12px',
          overflow: 'hidden',
          marginTop: '20px',
        }}
      >
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #334155', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <p style={{ color: '#f1f5f9', fontSize: '14px', fontWeight: 600, margin: 0 }}>Programme Users</p>
            <p style={{ color: '#94a3b8', fontSize: '12px', margin: '2px 0 0' }}>{accessRows.length} user{accessRows.length !== 1 ? 's' : ''} with access</p>
          </div>
        </div>

        {/* Add User Form */}
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #334155', background: '#0f172a22' }}>
          <form action={addUserToProgramme.bind(null, params.id) as unknown as (formData: FormData) => Promise<void>} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input
              type="email"
              name="email"
              required
              placeholder="user@example.com"
              style={{
                flex: 1,
                background: '#0f172a',
                border: '1px solid #334155',
                borderRadius: '6px',
                padding: '7px 10px',
                color: '#f1f5f9',
                fontSize: '12px',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              style={{
                background: '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: '6px',
                padding: '7px 14px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Add User
            </button>
          </form>
        </div>

        {/* Users Table */}
        {accessRows.length === 0 ? (
          <div style={{ padding: '24px 20px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
            No users assigned to this programme yet.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #334155' }}>
                {['Email', 'Name', 'Role', ''].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: '10px 20px',
                      textAlign: 'left',
                      color: '#64748b',
                      fontSize: '10px',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {accessRows.map((row) => {
                const user = userMap[row.userId]
                return (
                  <tr key={row.id} style={{ borderBottom: '1px solid #1e3a5f' }}>
                    <td style={{ padding: '10px 20px', color: '#f1f5f9' }}>{user?.email ?? row.userId}</td>
                    <td style={{ padding: '10px 20px', color: '#94a3b8' }}>{user?.name ?? '—'}</td>
                    <td style={{ padding: '10px 20px', color: '#94a3b8' }}>
                      <span style={{ fontSize: '10px', fontWeight: 600, color: '#60a5fa' }}>
                        {row.role.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td style={{ padding: '10px 20px', textAlign: 'right' }}>
                      <form action={removeUserFromProgramme.bind(null, params.id, row.userId)}>
                        <button
                          type="submit"
                          style={{
                            background: 'transparent',
                            border: '1px solid #ef444433',
                            borderRadius: '4px',
                            color: '#ef4444',
                            fontSize: '11px',
                            padding: '3px 8px',
                            cursor: 'pointer',
                          }}
                        >
                          Remove
                        </button>
                      </form>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
