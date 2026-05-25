import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { selectProgramme } from './actions'

// Inline sector SVG icons
function SectorIcon({ sector }: { sector: string }) {
  switch (sector) {
    case 'HEALTH':
      return (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      )
    case 'IT':
      return (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      )
    case 'FLEET':
      return (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" />
        </svg>
      )
    case 'SECURITY':
      return (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      )
    case 'CONSTRUCTION':
      return (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 20h20M4 20V10l8-6 8 6v10" />
        </svg>
      )
    case 'STATIONERY':
      return (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="2" x2="22" y2="6" /><path d="M7.5 20.5 19 9l-4-4L3.5 16.5 2 22z" />
        </svg>
      )
    default:
      return (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
        </svg>
      )
  }
}

// Tailwind class strings — avoids inline style mixing
const STATUS_PILL: Record<string, { label: string; cls: string }> = {
  ACTIVE:    { label: 'Active',    cls: 'bg-green-500/10 text-green-500 border border-green-500/25' },
  DRAFT:     { label: 'Draft',     cls: 'bg-slate-400/10 text-slate-400 border border-slate-400/25' },
  SUSPENDED: { label: 'Suspended', cls: 'bg-amber-500/10 text-amber-500 border border-amber-500/25' },
  CLOSED:    { label: 'Closed',    cls: 'bg-red-500/10 text-red-500 border border-red-500/25' },
}

export default async function SelectProgrammePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await prisma.userProfile.findUnique({
    where: { id: user.id },
    select: { role: true },
  })

  // SUPER_ADMIN sees all active programmes; others see their assigned ones
  const programmes = profile?.role === 'SUPER_ADMIN'
    ? await prisma.programme.findMany({
        where: { status: 'ACTIVE' },
        orderBy: { contractRef: 'asc' },
      })
    : await prisma.programme.findMany({
        where: {
          userAccess: { some: { userId: user.id } },
          status: 'ACTIVE',
        },
        orderBy: { contractRef: 'asc' },
      })

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4 py-8">
      {/* Header */}
      <div className="mb-10 text-center">
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-[10px] bg-[#1e6e25] flex items-center justify-center">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </div>
          <span className="text-slate-100 font-bold text-xl tracking-tight">NHSCP Supply Chain</span>
        </div>
        <p className="text-slate-400 text-sm">Select a programme to continue</p>
      </div>

      {/* Cards */}
      {programmes.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-10 text-center max-w-[400px]">
          <p className="text-slate-100 font-semibold mb-2">No programmes assigned</p>
          <p className="text-slate-500 text-[13px]">Contact your administrator to gain access.</p>
        </div>
      ) : (
        <div
          className="grid gap-4 w-full max-w-[740px]"
          style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}
        >
          {programmes.map((prog) => {
            const status = STATUS_PILL[prog.status] ?? { label: prog.status, cls: 'bg-slate-400/10 text-slate-400 border border-slate-400/25' }
            return (
              <form
                key={prog.id}
                action={selectProgramme.bind(null, prog.id)}
                className="block"
              >
                <button
                  type="submit"
                  className="bg-slate-800 border border-slate-700 rounded-xl p-5 cursor-pointer text-left transition-colors duration-150 w-full block hover:border-[#2a8c31] hover:bg-[#243b2b] focus-visible:outline-2 focus-visible:outline-[#4ade80] focus-visible:outline-offset-2"
                  aria-label={`Select programme: ${prog.name}`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="text-green-400 bg-[#14532d] rounded-lg p-2 flex">
                      <SectorIcon sector={prog.sector} />
                    </div>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${status.cls}`}>
                      {status.label}
                    </span>
                  </div>

                  <p className="text-slate-100 font-bold text-base mb-1 tracking-tight">
                    {prog.name}
                  </p>

                  <p className="text-slate-500 text-xs mb-3 font-mono">
                    {prog.contractRef}
                  </p>

                  {prog.shortName && (
                    <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-semibold tracking-[0.05em] bg-[#1e3a5f] text-blue-400">
                      {prog.shortName}
                    </span>
                  )}
                </button>
              </form>
            )
          })}
        </div>
      )}

      {/* Footer */}
      <p className="text-slate-700 text-xs mt-8">
        Batho Pele Group · National Health Supply Programmes
      </p>
    </div>
  )
}
