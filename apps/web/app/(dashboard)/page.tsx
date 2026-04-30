import { createClient } from '@/lib/supabase/server'

export default async function DashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Control Tower</h1>
        <p className="text-sm text-gray-500 mt-1">
          Welcome back, {user?.email} · Pilot RT75-2025
        </p>
      </div>

      {/* KPI summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Onboarded Facilities" value="50" sub="Gauteng pilot" trend="up" />
        <StatCard label="Active Warehouses" value="1" sub="Midrand hub live" />
        <StatCard label="Orders This Month" value="—" sub="Awaiting first order" />
        <StatCard label="Deliveries (48h SLA)" value="—" sub="No deliveries yet" />
      </div>

      {/* Status banner */}
      <div className="rounded-2xl bg-brand-50 border border-brand-200 p-6 flex items-start gap-4">
        <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-brand-500 flex items-center justify-center">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        </div>
        <div>
          <h2 className="font-semibold text-brand-800">Platform ready for pilot operations</h2>
          <p className="text-sm text-brand-700 mt-0.5">
            Database seeded · 50 Gauteng facilities onboarded · Midrand hub active.
            Next step: create your first order or add stock to the Midrand warehouse.
          </p>
        </div>
      </div>
    </div>
  )
}

function StatCard({
  label,
  value,
  sub,
  trend,
}: {
  label: string
  value: string
  sub: string
  trend?: 'up' | 'down'
}) {
  return (
    <div className="bg-white rounded-2xl shadow-card border border-surface-border p-5">
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
      <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
      <p className="text-xs text-gray-400 mt-1">{sub}</p>
    </div>
  )
}
