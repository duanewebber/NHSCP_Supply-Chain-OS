import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getProgrammeContext } from '@/lib/programme'
import DashboardNav from '@/components/DashboardNav'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  let userRole = 'FACILITY_MANAGER'
  try {
    const profile = await prisma.userProfile.findUnique({
      where: { id: user.id },
      select: { role: true },
    })
    userRole = profile?.role ?? 'FACILITY_MANAGER'
  } catch {
    // DB unavailable — render with default role
  }

  let programmeName = 'NHSCP'
  let programmeContractRef = ''
  try {
    const ctx = await getProgrammeContext()
    programmeName = ctx.programmeName
    programmeContractRef = ctx.programmeContractRef
  } catch {
    // No programme selected yet — layout still renders
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#f1f5f9' }}>
      <DashboardNav userEmail={user.email ?? ''} userRole={userRole} programmeName={programmeName} programmeContractRef={programmeContractRef} />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top context bar */}
        <header className="flex-shrink-0 flex items-center px-6 gap-4" style={{ height: '40px', background: '#ffffff', borderBottom: '1px solid #e2e8f0' }}>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: '#22c55e' }} />
            <span className="text-xs font-medium" style={{ color: '#64748b' }}>Live · {programmeName}</span>
          </div>
          <span style={{ color: '#e2e8f0' }}>|</span>
          <span className="text-xs" style={{ color: '#94a3b8' }}>National Health Sector Condom Programme</span>
          {programmeContractRef && (
            <>
              <span style={{ color: '#e2e8f0' }}>|</span>
              <span className="text-xs font-mono" style={{ color: '#94a3b8' }}>Contract {programmeContractRef}</span>
            </>
          )}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs font-mono" style={{ color: '#94a3b8' }}>NDoH · National Treasury</span>
            <Link href="/select-programme" className="text-xs text-slate-400 hover:text-slate-600">Switch ⇄</Link>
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
