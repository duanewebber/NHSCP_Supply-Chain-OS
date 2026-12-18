import { requireAdmin } from '@/lib/auth/requireAdmin'
import { prisma } from '@/lib/prisma'
import type { AuditAction } from '@prisma/client'

const AUDIT_ACTIONS: AuditAction[] = [
  'CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT',
  'DISPATCH', 'DELIVER', 'ALLOCATE', 'RESOLVE',
  'LOGIN', 'LOGOUT', 'EXPORT', 'IMPORT',
]

// Tailwind class strings for each action badge — avoids inline style mixing
const ACTION_BADGE: Record<AuditAction, string> = {
  CREATE:   'bg-[#1e3a5f] text-blue-300',
  UPDATE:   'bg-[#1e3a5f] text-blue-300',
  APPROVE:  'bg-green-950 text-green-300',
  DELETE:   'bg-red-950 text-red-300',
  REJECT:   'bg-red-950 text-red-300',
  DISPATCH: 'bg-amber-900 text-yellow-300',
  DELIVER:  'bg-amber-900 text-yellow-300',
  ALLOCATE: 'bg-violet-950 text-violet-300',
  RESOLVE:  'bg-violet-950 text-violet-300',
  LOGIN:    'bg-slate-800 text-slate-400',
  LOGOUT:   'bg-slate-800 text-slate-400',
  EXPORT:   'bg-violet-950 text-violet-300',
  IMPORT:   'bg-violet-950 text-violet-300',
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
        <h1 className="text-2xl font-bold text-slate-900">Audit Log</h1>
        <p className="text-sm mt-1 text-slate-500">PFMA immutable audit trail — all system events</p>
      </div>

      {/* Filter bar */}
      <form method="GET" className="mb-4 flex items-center gap-3">
        <label htmlFor="action-filter" className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Action
        </label>
        <select
          id="action-filter"
          name="action"
          defaultValue={actionFilter ?? ''}
          className="px-3 py-1.5 text-sm rounded-md border border-slate-200 bg-white text-slate-900"
        >
          <option value="">All actions</option>
          {AUDIT_ACTIONS.map(a => (
            <option key={a} value={a} className={actionFilter === a ? 'font-bold' : ''}>
              {a}
            </option>
          ))}
        </select>
        <input type="hidden" name="page" value="1" />
        <button
          type="submit"
          className="px-3 py-1.5 text-xs font-semibold rounded-md bg-slate-900 text-white"
        >
          Filter
        </button>
        {actionFilter && (
          <a href="/audit" className="text-xs text-slate-500">Clear filter</a>
        )}
      </form>

      {/* Table */}
      <div className="rounded-xl overflow-hidden mb-4 bg-white border border-slate-200">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Timestamp</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Action</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Entity</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">User</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Notes</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-400">
                  No audit entries found.
                </td>
              </tr>
            )}
            {entries.map((entry) => {
              const badgeCls = ACTION_BADGE[entry.action] ?? 'bg-slate-800 text-slate-400'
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
                <tr key={entry.id} className="border-b border-slate-100">
                  <td className="px-4 py-3 text-xs font-mono whitespace-nowrap text-slate-500">
                    {entry.createdAt.toLocaleString('en-ZA')}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wider ${badgeCls}`}>
                      {entry.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {beforeAfter ? (
                      <details>
                        <summary className="cursor-pointer list-none text-slate-900">
                          <span className="font-medium">{entry.entityType}</span>
                          <span className="text-slate-400"> · </span>
                          <span className="font-mono text-[10px]">{entry.entityId}</span>
                        </summary>
                        <pre className="font-mono text-xs p-3 mt-2 rounded overflow-x-auto bg-slate-50 text-slate-700 max-w-[400px]">
                          {beforeAfter}
                        </pre>
                      </details>
                    ) : (
                      <span>
                        <span className="font-medium text-slate-900">{entry.entityType}</span>
                        <span className="text-slate-400"> · </span>
                        <span className="font-mono text-[10px] text-slate-500">{entry.entityId}</span>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {entry.userEmail ?? 'System'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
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
        <p className="text-xs text-slate-500">
          Page {page} of {totalPages} · {total.toLocaleString('en-ZA')} total entries
        </p>
        <div className="flex items-center gap-2">
          {prevUrl ? (
            <a
              href={prevUrl}
              className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-100 text-slate-900 border border-slate-200"
            >
              ← Previous
            </a>
          ) : (
            <span className="px-3 py-1.5 text-xs font-medium rounded-md text-slate-400 border border-slate-100">
              ← Previous
            </span>
          )}
          {nextUrl ? (
            <a
              href={nextUrl}
              className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-100 text-slate-900 border border-slate-200"
            >
              Next →
            </a>
          ) : (
            <span className="px-3 py-1.5 text-xs font-medium rounded-md text-slate-400 border border-slate-100">
              Next →
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
