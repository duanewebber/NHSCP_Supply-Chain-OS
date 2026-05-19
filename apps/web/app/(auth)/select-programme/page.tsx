import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { selectProgramme } from './actions'

// Inline sector SVG icons
function SectorIcon({ sector }: { sector: string }) {
  switch (sector) {
    case 'HEALTH':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      )
    case 'IT':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      )
    case 'FLEET':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" />
        </svg>
      )
    case 'SECURITY':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      )
    case 'CONSTRUCTION':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 20h20M4 20V10l8-6 8 6v10" />
        </svg>
      )
    case 'STATIONERY':
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="2" x2="22" y2="6" /><path d="M7.5 20.5 19 9l-4-4L3.5 16.5 2 22z" />
        </svg>
      )
    default:
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
        </svg>
      )
  }
}

const STATUS_PILL: Record<string, { label: string; color: string }> = {
  ACTIVE:    { label: 'Active',    color: '#22c55e' },
  DRAFT:     { label: 'Draft',     color: '#94a3b8' },
  SUSPENDED: { label: 'Suspended', color: '#f59e0b' },
  CLOSED:    { label: 'Closed',    color: '#ef4444' },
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
    <div style={{ minHeight: '100vh', background: '#0f172a', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 16px' }}>
      {/* Header */}
      <div style={{ marginBottom: '40px', textAlign: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', marginBottom: '16px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#1e6e25', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </div>
          <span style={{ color: '#f1f5f9', fontWeight: 700, fontSize: '20px', letterSpacing: '-0.02em' }}>NHSCP Supply Chain</span>
        </div>
        <p style={{ color: '#94a3b8', fontSize: '14px', margin: 0 }}>Select a programme to continue</p>
      </div>

      {/* Cards */}
      {programmes.length === 0 ? (
        <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px', padding: '40px', textAlign: 'center', maxWidth: '400px' }}>
          <p style={{ color: '#f1f5f9', fontWeight: 600, margin: '0 0 8px' }}>No programmes assigned</p>
          <p style={{ color: '#64748b', fontSize: '13px', margin: 0 }}>Contact your administrator to gain access.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px', width: '100%', maxWidth: '740px' }}>
          {programmes.map((prog) => {
            const status = STATUS_PILL[prog.status] ?? { label: prog.status, color: '#94a3b8' }
            return (
              <form
                key={prog.id}
                action={selectProgramme.bind(null, prog.id)}
                style={{ display: 'contents' }}
              >
                <button
                  type="submit"
                  style={{
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '12px',
                    padding: '20px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'border-color 0.15s, background 0.15s',
                    width: '100%',
                  }}
                  onMouseEnter={e => {
                    const el = e.currentTarget as HTMLButtonElement
                    el.style.borderColor = '#2a8c31'
                    el.style.background = '#243b2b'
                  }}
                  onMouseLeave={e => {
                    const el = e.currentTarget as HTMLButtonElement
                    el.style.borderColor = '#334155'
                    el.style.background = '#1e293b'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div style={{ color: '#4ade80', background: '#14532d', borderRadius: '8px', padding: '8px', display: 'flex' }}>
                      <SectorIcon sector={prog.sector} />
                    </div>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center',
                      padding: '2px 8px', borderRadius: '999px',
                      fontSize: '11px', fontWeight: 600,
                      background: `${status.color}20`, color: status.color,
                      border: `1px solid ${status.color}40`,
                    }}>
                      {status.label}
                    </span>
                  </div>

                  <p style={{ color: '#f1f5f9', fontWeight: 700, fontSize: '16px', margin: '0 0 4px', letterSpacing: '-0.01em' }}>
                    {prog.name}
                  </p>

                  <p style={{ color: '#64748b', fontSize: '12px', margin: '0 0 12px', fontFamily: 'monospace' }}>
                    {prog.contractRef}
                  </p>

                  {prog.shortName && (
                    <span style={{
                      display: 'inline-flex', padding: '2px 8px', borderRadius: '4px',
                      fontSize: '11px', fontWeight: 600, letterSpacing: '0.05em',
                      background: '#1e3a5f', color: '#60a5fa',
                    }}>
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
      <p style={{ color: '#334155', fontSize: '12px', marginTop: '32px' }}>
        Batho Pele Group · National Health Supply Programmes
      </p>
    </div>
  )
}
