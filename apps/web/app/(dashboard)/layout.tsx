import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getProgramme } from '@/lib/programme'
import DashboardNav from '@/components/DashboardNav'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  let userRole = 'FACILITY_MANAGER'
  let programme: { name: string; shortName: string | null; contractRef: string } = {
    name: 'NHSCP', shortName: null, contractRef: '',
  }
  let canSwitch = false

  try {
    const [profile, activeProgramme] = await Promise.all([
      prisma.userProfile.findUnique({
        where: { id: user.id },
        select: { role: true },
      }),
      getProgramme(),
    ])

    userRole = profile?.role ?? 'FACILITY_MANAGER'
    programme = {
      name: activeProgramme.name,
      shortName: activeProgramme.shortName,
      contractRef: activeProgramme.contractRef,
    }

    if (profile?.role === 'SUPER_ADMIN') {
      canSwitch = true
    } else {
      const count = await prisma.userProgrammeAccess.count({
        where: { userId: user.id },
      })
      canSwitch = count > 1
    }
  } catch {
    // DB unavailable or header missing — render with defaults
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#f1f5f9' }}>
      <DashboardNav
        userEmail={user.email ?? ''}
        userRole={userRole}
        programme={programme}
        canSwitch={canSwitch}
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top context bar */}
        <header className="flex-shrink-0 flex items-center px-6 gap-4" style={{ height: '40px', background: '#ffffff', borderBottom: '1px solid #e2e8f0' }}>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: '#22c55e' }} />
            <span className="text-xs font-medium" style={{ color: '#64748b' }}>Live · {programme.shortName ?? programme.name}</span>
          </div>
          <span style={{ color: '#e2e8f0' }}>|</span>
          <span className="text-xs" style={{ color: '#94a3b8' }}>National Health Sector Condom Programme</span>
          <span style={{ color: '#e2e8f0' }}>|</span>
          <span className="text-xs font-mono" style={{ color: '#94a3b8' }}>Contract {programme.contractRef}</span>
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs font-mono" style={{ color: '#94a3b8' }}>NDoH · National Treasury</span>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">
          <div className="p-5 max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
