import { requireAdmin } from '@/lib/auth/requireAdmin'
import { prisma } from '@/lib/prisma'
import type { AuditAction } from '@prisma/client'

const AUDIT_ACTIONS: AuditAction[] = [
  'CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT',
  'DISPATCH', 'DELIVER', 'ALLOCATE', 'RESOLVE',
  'LOGIN', 'LOGOUT', 'EXPORT', 'IMPORT',
]

const ACTION_BADGE: Record<AuditAction, { bg: string; text: string }> = {
  CREATE:   { bg: '#1e3a5f', text: '#93c5fd' },
  UPDATE:   { bg: '#1e3a5f', text: '#93c5fd' },
  APPROVE:  { bg: '#14532d', text: '#86efac' },
  DELETE:   { bg: '#450a0a', text: '#fca5a5' },
  REJECT:   { bg: '#450a0a', text: '#fca5a5' },
  DISPATCH: { bg: '#78350f', text: '#fcd34d' },
  DELIVER:  { bg: '#78350f', text: '#fcd34d' },
  ALLOCATE: { bg: '#4c1d95', text: '#c4b5fd' },
  RESOLVE:  { bg: '#4c1d95', text: '#c4b5fd' },
  LOGIN:    { bg: '#1e293b', text: '#94a3b8' },
  LOGOUT:   { bg: '#1e293b', text: '#94a3b8' },
  EXPORT:   { bg: '#4c1d95', text: '#c4b5fd' },
  IMPORT:   { bg: '#4c1d95', text: '#c4b5fd' },
}

function buildUrl(base: string, params: Record<string, string | undefined>): string {
  // 'http://localhost' is a throwaway base — only pathname+search is returned
  const url = new URL(base, 'http://localhost')
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined) url.searchParams.set(k, v)
    else url.searchParams.delete(k)
  })
  return url.pathname + (url.search ? url.search : '')
}

type PageProps = {
  searchParams: { action?: string; page?: string }
}

export default async function AuditPage({ searchParams }: PageProps) {
  await requireAdmin()

  const actionFilter = AUDIT_ACTIONS.includes(searchParams.action as AuditAction)
    ? (searchParams.action as AuditAction)
    : undefined
  const page = Math.max(1, parseInt(searchParams.page ?? '1', 10) || 1)
  const PAGE_SIZE = 50

  const where = actionFilter ? { action: actionFilter } : {}

  const [entries, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    prisma.auditLog.count({ where }),
  ])

  const totalPages = Math.ceil(total / PAGE_SIZE) || 1

  const prevUrl = page > 1
    ? buildUrl('/audit', { action: actionFilter, page: String(page - 1) })
    : null
  const nextUrl = page < totalPages
    ? buildUrl('/audit', { action: actionFilter, page: String(page + 1) })
    : null

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ color: '#0f172a' }}>Audit Log</h1>
        <p className="text-sm mt-1" style={{ color: '#64748b' }}>PFMA immutable audit trail — all system events</p>
      </div>

      {/* Filter bar */}
      <form method="GET" className="mb-4 flex items-center gap-3">
        <label htmlFor="action-filter" className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>
          Action
        </label>
        <select
          id="action-filter"
          name="action"
          defaultValue={actionFilter ?? ''}
          className="px-3 py-1.5 text-sm rounded-md border"
          style={{ border: '1px solid #e2e8f0', background: '#ffffff', color: '#0f172a' }}
        >
          <option value="">All actions</option>
          {AUDIT_ACTIONS.map(a => (
            <option key={a} value={a} style={actionFilter === a ? { fontWeight: 700 } : {}}>
              {a}
            </option>
          ))}
        </select>
        <input type="hidden" name="page" value="1" />
        <button
          type="submit"
          className="px-3 py-1.5 text-xs font-semibold rounded-md"
          style={{ background: '#0f172a', color: '#ffffff' }}
        >
          Filter
        </button>
        {actionFilter && (
          <a href="/audit" className="text-xs" style={{ color: '#64748b' }}>Clear filter</a>
        )}
      </form>

      {/* Table */}
      <div className="rounded-xl overflow-hidden mb-4" style={{ background: '#ffffff', border: '1px solid #e2e8f0' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>Timestamp</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>Action</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>Entity</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>User</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>Notes</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm" style={{ color: '#94a3b8' }}>
                  No audit entries found.
                </td>
              </tr>
            )}
            {entries.map((entry) => {
              const badge = ACTION_BADGE[entry.action] ?? { bg: '#1e293b', text: '#94a3b8' }
              const notes = entry.notes
                ? entry.notes.length > 60
                  ? entry.notes.slice(0, 60) + '…'
                  : entry.notes
                : '—'
              const diffObj: Record<string, unknown> = {}
              if (entry.before !== null) diffObj.before = entry.before
              if (entry.after !== null) diffObj.after = entry.after
              const beforeAfter = Object.keys(diffObj).length > 0
                ? JSON.stringify(diffObj, null, 2)
                : null

              return (
                <tr key={entry.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td className="px-4 py-3 text-xs font-mono whitespace-nowrap" style={{ color: '#64748b' }}>
                    {entry.createdAt.toLocaleString('en-ZA')}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wider"
                      style={{ background: badge.bg, color: badge.text }}
                    >
                      {entry.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {beforeAfter ? (
                      <details>
                        <summary className="cursor-pointer" style={{ listStyle: 'none', color: '#0f172a' }}>
                          <span className="font-medium">{entry.entityType}</span>
                          <span style={{ color: '#94a3b8' }}> · </span>
                          <span className="font-mono text-[10px]">{entry.entityId}</span>
                        </summary>
                        <pre
                          className="font-mono text-xs p-3 mt-2 rounded overflow-x-auto"
                          style={{ background: '#f8fafc', color: '#334155', maxWidth: '400px' }}
                        >
                          {beforeAfter}
                        </pre>
                      </details>
                    ) : (
                      <span>
                        <span className="font-medium" style={{ color: '#0f172a' }}>{entry.entityType}</span>
                        <span style={{ color: '#94a3b8' }}> · </span>
                        <span className="font-mono text-[10px]" style={{ color: '#64748b' }}>{entry.entityId}</span>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: '#64748b' }}>
                    {entry.userEmail ?? 'System'}
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: '#64748b' }}>
                    {notes}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-xs" style={{ color: '#64748b' }}>
          Page {page} of {totalPages} · {total.toLocaleString('en-ZA')} total entries
        </p>
        <div className="flex items-center gap-2">
          {prevUrl ? (
            <a
              href={prevUrl}
              className="px-3 py-1.5 text-xs font-medium rounded-md"
              style={{ background: '#f1f5f9', color: '#0f172a', border: '1px solid #e2e8f0' }}
            >
              ← Previous
            </a>
          ) : (
            <span className="px-3 py-1.5 text-xs font-medium rounded-md" style={{ color: '#94a3b8', border: '1px solid #f1f5f9' }}>
              ← Previous
            </span>
          )}
          {nextUrl ? (
            <a
              href={nextUrl}
              className="px-3 py-1.5 text-xs font-medium rounded-md"
              style={{ background: '#f1f5f9', color: '#0f172a', border: '1px solid #e2e8f0' }}
            >
              Next →
            </a>
          ) : (
            <span className="px-3 py-1.5 text-xs font-medium rounded-md" style={{ color: '#94a3b8', border: '1px solid #f1f5f9' }}>
              Next →
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
