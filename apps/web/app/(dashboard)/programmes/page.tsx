import Link from 'next/link'
import { requireAdmin } from '@/lib/auth/requireAdmin'
import { prisma } from '@/lib/prisma'

const STATUS_BADGE: Record<string, { label: string; color: string }> = {
  ACTIVE:    { label: 'Active',    color: '#22c55e' },
  DRAFT:     { label: 'Draft',     color: '#94a3b8' },
  SUSPENDED: { label: 'Suspended', color: '#f59e0b' },
  CLOSED:    { label: 'Closed',    color: '#ef4444' },
}

function formatPeriod(start: Date | null, end: Date | null): string {
  if (!start && !end) return '—'
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' })
  if (start && end) return `${fmt(start)} – ${fmt(end)}`
  if (start) return `${fmt(start)} –`
  if (end) return `– ${fmt(end!)}`
  return '—'
}

export default async function ProgrammesPage() {
  await requireAdmin()

  const programmes = await prisma.programme.findMany({
    orderBy: { contractRef: 'asc' },
    include: { _count: { select: { userAccess: true } } },
  })

  return (
    <>
      <style>{`
        .prog-row:hover { background: #1e3a5f; }
        .prog-action-link { color: #60a5fa; text-decoration: none; }
        .prog-action-link:hover { color: #93c5fd; text-decoration: underline; }
        .new-btn:hover { background: #2563eb; }
      `}</style>

      <div style={{ padding: '24px 32px', maxWidth: '1100px' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
          <div>
            <h1 style={{ color: '#f1f5f9', fontSize: '20px', fontWeight: 700, letterSpacing: '-0.02em', margin: 0 }}>
              Programmes
            </h1>
            <p style={{ color: '#94a3b8', fontSize: '13px', margin: '4px 0 0' }}>
              All transversal supply chain programmes
            </p>
          </div>
          <Link
            href="/programmes/new"
            className="new-btn"
            style={{
              background: '#3b82f6',
              color: '#fff',
              padding: '8px 16px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 600,
              textDecoration: 'none',
              transition: 'background 150ms ease',
            }}
          >
            + New Programme
          </Link>
        </div>

        {/* Table */}
        <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #334155' }}>
                {['Contract Ref', 'Name', 'Sector', 'Status', 'Users', 'Contract Period', 'Actions'].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: '12px 16px',
                      textAlign: 'left',
                      color: '#94a3b8',
                      fontSize: '11px',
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
              {programmes.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '32px 16px', textAlign: 'center', color: '#64748b' }}>
                    No programmes found. Create the first one.
                  </td>
                </tr>
              ) : (
                programmes.map((p) => {
                  const badge = STATUS_BADGE[p.status] ?? { label: p.status, color: '#94a3b8' }
                  return (
                    <tr
                      key={p.id}
                      className="prog-row"
                      style={{ borderBottom: '1px solid #334155', transition: 'background 150ms ease' }}
                    >
                      <td style={{ padding: '12px 16px', color: '#f1f5f9', fontWeight: 600 }}>
                        {p.contractRef}
                      </td>
                      <td style={{ padding: '12px 16px', color: '#f1f5f9' }}>
                        <div>{p.name}</div>
                        {p.shortName && (
                          <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '2px' }}>{p.shortName}</div>
                        )}
                      </td>
                      <td style={{ padding: '12px 16px', color: '#94a3b8' }}>{p.sector}</td>
                      <td style={{ padding: '12px 16px' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontSize: '11px',
                            fontWeight: 600,
                            color: badge.color,
                            background: `${badge.color}22`,
                            border: `1px solid ${badge.color}55`,
                          }}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', color: '#94a3b8' }}>
                        {p._count.userAccess}
                      </td>
                      <td style={{ padding: '12px 16px', color: '#94a3b8' }}>
                        {formatPeriod(p.contractStart, p.contractEnd)}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <Link
                          href={`/programmes/${p.id}`}
                          className="prog-action-link"
                          style={{ fontSize: '13px' }}
                        >
                          Settings
                        </Link>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
