'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

// ─── Supply chain network diagram ────────────────────────────────────────────

function SupplyChainDiagram() {
  const national = { x: 220, y: 38 }
  const provincial = [
    { x: 75, y: 115 },
    { x: 220, y: 122 },
    { x: 365, y: 115 },
  ]
  const districts = [
    { x: 32, y: 192, p: 0 }, { x: 102, y: 196, p: 0 },
    { x: 175, y: 196, p: 1 }, { x: 265, y: 196, p: 1 },
    { x: 338, y: 196, p: 2 }, { x: 408, y: 192, p: 2 },
  ]
  const facilities = [
    { x: 18, y: 238 }, { x: 42, y: 246 }, { x: 70, y: 240 }, { x: 118, y: 244 },
    { x: 160, y: 240 }, { x: 192, y: 247 }, { x: 252, y: 247 }, { x: 282, y: 240 },
    { x: 320, y: 240 }, { x: 350, y: 247 }, { x: 382, y: 240 }, { x: 415, y: 244 },
  ]

  return (
    <svg
      viewBox="0 0 440 262"
      className="w-full"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <filter id="node-glow">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="node-glow-sm">
          <feGaussianBlur stdDeviation="1.5" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* National → Provincial lines */}
      {provincial.map((p, i) => (
        <line key={`np-${i}`}
          x1={national.x} y1={national.y + 14}
          x2={p.x} y2={p.y - 9}
          stroke="rgba(74,222,128,0.22)" strokeWidth="1"
        />
      ))}

      {/* Provincial → District lines */}
      {districts.map((d, i) => {
        const p = provincial[d.p]
        return (
          <line key={`pd-${i}`}
            x1={p.x} y1={p.y + 9}
            x2={d.x} y2={d.y - 6}
            stroke="rgba(74,222,128,0.18)" strokeWidth="0.8"
          />
        )
      })}

      {/* District → Facility lines */}
      {facilities.map((f, i) => {
        const d = districts[Math.floor(i / 2)]
        return (
          <line key={`df-${i}`}
            x1={d.x} y1={d.y + 6}
            x2={f.x} y2={f.y - 3}
            stroke="rgba(74,222,128,0.12)" strokeWidth="0.6"
          />
        )
      })}

      {/* Animated flow packets — 6 paths */}
      {[
        { x1: national.x, y1: national.y + 14, x2: provincial[0].x, y2: provincial[0].y - 9, delay: '0s' },
        { x1: national.x, y1: national.y + 14, x2: provincial[2].x, y2: provincial[2].y - 9, delay: '0.8s' },
        { x1: provincial[1].x, y1: provincial[1].y + 9, x2: districts[2].x, y2: districts[2].y - 6, delay: '1.4s' },
        { x1: provincial[0].x, y1: provincial[0].y + 9, x2: districts[1].x, y2: districts[1].y - 6, delay: '2s' },
        { x1: districts[3].x, y1: districts[3].y + 6, x2: facilities[7].x, y2: facilities[7].y - 3, delay: '2.6s' },
        { x1: districts[4].x, y1: districts[4].y + 6, x2: facilities[9].x, y2: facilities[9].y - 3, delay: '3.2s' },
      ].map((seg, i) => (
        <circle key={`pkt-${i}`} r="2" fill="#4ade80" opacity="0">
          <animateMotion
            dur="2.4s"
            repeatCount="indefinite"
            begin={seg.delay}
            path={`M ${seg.x1},${seg.y1} L ${seg.x2},${seg.y2}`}
          />
          <animate attributeName="opacity" values="0;0.9;0.9;0" dur="2.4s" repeatCount="indefinite" begin={seg.delay} />
        </circle>
      ))}

      {/* Facility dots */}
      {facilities.map((f, i) => (
        <circle key={`f-${i}`} cx={f.x} cy={f.y} r="2.5"
          fill="rgba(74,222,128,0.45)" />
      ))}

      {/* District nodes */}
      {districts.map((d, i) => (
        <g key={`d-${i}`} filter="url(#node-glow-sm)">
          <circle cx={d.x} cy={d.y} r="6" fill="#166534" />
          <circle cx={d.x} cy={d.y} r="4" fill="#22c55e" opacity="0.7" />
        </g>
      ))}

      {/* Provincial nodes */}
      {provincial.map((p, i) => (
        <g key={`p-${i}`}>
          <circle cx={p.x} cy={p.y} r="9" fill="rgba(34,197,94,0.15)" />
          <circle cx={p.x} cy={p.y} r="9" fill="rgba(74,222,128,0.08)"
            stroke="rgba(74,222,128,0.4)" strokeWidth="0.8">
            <animate attributeName="r" values="9;13;9" dur="3s" repeatCount="indefinite" begin={`${i * 0.8}s`} />
            <animate attributeName="opacity" values="1;0;1" dur="3s" repeatCount="indefinite" begin={`${i * 0.8}s`} />
          </circle>
          <circle cx={p.x} cy={p.y} r="6" fill="#16a34a" filter="url(#node-glow-sm)" />
          <circle cx={p.x} cy={p.y} r="3.5" fill="#4ade80" />
        </g>
      ))}

      {/* National depot — central node */}
      <g filter="url(#node-glow)">
        <circle cx={national.x} cy={national.y} r="22" fill="rgba(74,222,128,0.06)" stroke="rgba(74,222,128,0.25)" strokeWidth="0.8">
          <animate attributeName="r" values="22;28;22" dur="2.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="1;0.2;1" dur="2.8s" repeatCount="indefinite" />
        </circle>
        <circle cx={national.x} cy={national.y} r="14" fill="#166534" stroke="rgba(74,222,128,0.6)" strokeWidth="1" />
        <circle cx={national.x} cy={national.y} r="9" fill="#22c55e" />
        <circle cx={national.x} cy={national.y} r="4.5" fill="#bbf7d0" />
      </g>
    </svg>
  )
}

// ─── Pillar item ──────────────────────────────────────────────────────────────

function Pillar({ icon, label, desc }: { icon: React.ReactNode; label: string; desc: string }) {
  return (
    <div className="flex gap-3">
      <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-brand-800 border border-brand-700 flex items-center justify-center text-green-400 mt-0.5">
        {icon}
      </div>
      <div>
        <p className="text-sm font-semibold text-white leading-tight">{label}</p>
        <p className="text-xs text-green-300/60 mt-0.5 leading-relaxed">{desc}</p>
      </div>
    </div>
  )
}

// ─── Login page ───────────────────────────────────────────────────────────────

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })

    if (authError) {
      setError(authError.message)
      setLoading(false)
      return
    }

    router.push('/dashboard')
    router.refresh()
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">

      {/* ── Left panel: mission & visual ── */}
      <div className="relative lg:w-[58%] bg-brand-900 overflow-hidden flex flex-col">

        {/* Subtle grid overlay */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'linear-gradient(rgba(74,222,128,1) 1px, transparent 1px), linear-gradient(90deg, rgba(74,222,128,1) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        {/* Radial glow from center */}
        <div className="absolute inset-0 opacity-20"
          style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 55%, #166534 0%, transparent 70%)' }}
        />

        <div className="relative z-10 flex flex-col h-full px-10 py-10 lg:px-12 lg:py-12">

          {/* Logo */}
          <div className="flex items-center gap-3 mb-10">
            <div className="w-9 h-9 rounded-xl bg-brand-600 border border-brand-500 flex items-center justify-center flex-shrink-0">
              {/* Connected-nodes icon: represents supply chain network */}
              <svg viewBox="0 0 20 20" fill="none" className="w-5 h-5">
                <circle cx="10" cy="4" r="2.2" fill="#bbf7d0" />
                <circle cx="3.5" cy="15" r="2.2" fill="#4ade80" />
                <circle cx="16.5" cy="15" r="2.2" fill="#4ade80" />
                <line x1="10" y1="6.2" x2="4.4" y2="13.2" stroke="#4ade80" strokeWidth="1.2" strokeLinecap="round" />
                <line x1="10" y1="6.2" x2="15.6" y2="13.2" stroke="#4ade80" strokeWidth="1.2" strokeLinecap="round" />
                <line x1="5.6" y1="15" x2="14.4" y2="15" stroke="rgba(74,222,128,0.5)" strokeWidth="1" strokeLinecap="round" strokeDasharray="1.5 2" />
              </svg>
            </div>
            <div>
              <p className="text-white font-bold text-base leading-none tracking-tight">NHSCP</p>
              <p className="text-green-400/60 text-[10px] mt-0.5 leading-none tracking-wide uppercase">Batho Pele Group</p>
            </div>
          </div>

          {/* Headline */}
          <div className="mb-8">
            <h1 className="text-3xl lg:text-4xl font-bold text-white leading-[1.15] tracking-tight">
              Medical Supply Chain<br />
              <span className="text-green-400">Intelligence for Africa</span>
            </h1>
            <p className="text-sm text-green-300/55 mt-4 leading-relaxed max-w-md">
              From the manufacturer&apos;s batch number to the last clinic in a remote district — full
              traceability, measurable outcomes, and real-time accountability for every donor,
              government and health partner.
            </p>
          </div>

          {/* Supply chain network diagram */}
          <div className="mb-8 -mx-2">
            <div className="flex items-center gap-6 mb-3 text-xs text-green-400/50 px-2">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-green-300 inline-block" />
                National depot
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
                Provincial hub
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green-700 inline-block" />
                District node
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-green-400/50 inline-block" />
                Health facility
              </span>
            </div>
            <SupplyChainDiagram />
          </div>

          {/* Three pillars */}
          <div className="space-y-4 mb-10">
            <Pillar
              icon={
                <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
                  <path d="M8 1L14 4.5V11.5L8 15L2 11.5V4.5L8 1Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
                  <path d="M8 1V15M2 4.5L14 11.5M14 4.5L2 11.5" stroke="currentColor" strokeWidth="0.8" strokeOpacity="0.5" />
                </svg>
              }
              label="End-to-End Batch Traceability"
              desc="SABS certification, customs clearance, cold-chain compliance and batch numbers tracked from origin to facility."
            />
            <Pillar
              icon={
                <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
                  <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.2" />
                  <path d="M5 8L7 10L11 6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
              label="Donor Fund Accountability"
              desc="Every unit procured, allocated and delivered is tied to a measurable health outcome — visible to all funding partners."
            />
            <Pillar
              icon={
                <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
                  <path d="M8 1.5C5.5 1.5 3.5 3.5 3.5 6C3.5 9.5 8 14.5 8 14.5C8 14.5 12.5 9.5 12.5 6C12.5 3.5 10.5 1.5 8 1.5Z" stroke="currentColor" strokeWidth="1.2" />
                  <circle cx="8" cy="6" r="1.5" fill="currentColor" />
                </svg>
              }
              label="Last-Mile Delivery Intelligence"
              desc="Proof-of-delivery, 48-hour SLA tracking and district-level inventory visibility down to the most remote clinic."
            />
          </div>

          {/* Pilot status */}
          <div className="mt-auto flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-xs text-green-400/70 bg-brand-800 border border-brand-700 rounded-full px-3 py-1">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              RT75-2025 · Gauteng Pilot Active
            </span>
            <span className="text-xs text-green-400/30">South Africa · 9 Provinces · 4,000+ Facilities</span>
          </div>
        </div>
      </div>

      {/* ── Right panel: sign-in form ── */}
      <div className="lg:w-[42%] flex items-center justify-center bg-white px-8 py-12 lg:px-14">
        <div className="w-full max-w-sm">

          {/* Header */}
          <div className="mb-8">
            <div className="inline-flex items-center gap-2 bg-brand-50 border border-brand-200 rounded-full px-3 py-1 mb-5">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-pulse" />
              <span className="text-xs font-medium text-brand-700">Authorised access only</span>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Welcome back</h2>
            <p className="text-sm text-gray-500 mt-1.5">
              Sign in to your NHSCP account to continue.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 transition-colors focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                placeholder="name@organisation.co.za"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 transition-colors focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700 flex gap-2 items-start">
                <svg viewBox="0 0 16 16" fill="currentColor" className="w-4 h-4 mt-0.5 flex-shrink-0 text-red-500">
                  <path fillRule="evenodd" d="M8 15A7 7 0 108 1a7 7 0 000 14zm0-10a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 018 5zm.75 6.5a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" clipRule="evenodd" />
                </svg>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Signing in…
                </span>
              ) : 'Sign in'}
            </button>
          </form>

          {/* Divider */}
          <div className="my-8 border-t border-gray-100" />

          {/* Trust indicators */}
          <div className="space-y-2.5">
            {[
              { icon: '🔒', text: 'Role-based access control · POPIA compliant' },
              { icon: '📦', text: 'Batch-level traceability · SABS-aligned' },
              { icon: '🌍', text: 'Built for Africa · Scaling to 54 countries' },
            ].map(({ icon, text }) => (
              <div key={text} className="flex items-center gap-2.5 text-xs text-gray-400">
                <span className="text-sm">{icon}</span>
                <span>{text}</span>
              </div>
            ))}
          </div>

          <p className="mt-8 text-center text-[11px] text-gray-300">
            Batho Pele Group · Pilot RT75-2025 · HIV Prevention Logistics
          </p>
        </div>
      </div>
    </div>
  )
}
