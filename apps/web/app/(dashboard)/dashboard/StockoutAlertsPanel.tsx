'use client'

import { useTransition } from 'react'
import { resolveStockoutAlert } from './actions'

type Alert = {
  id: string
  referenceNumber: string
  urgency: 'CRITICAL' | 'URGENT' | 'NORMAL'
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED'
  parsedProduct: string | null
  parsedFacility: string | null
  product: { name: string } | null
  facility: { name: string } | null
  participant: { name: string }
  createdAt: Date
}

const URGENCY_BADGE: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  CRITICAL: { label: 'CRITICAL', color: '#dc2626', bg: '#fef2f2', icon: '🚨' },
  URGENT:   { label: 'URGENT',   color: '#d97706', bg: '#fffbeb', icon: '⚠️' },
  NORMAL:   { label: 'NORMAL',   color: '#64748b', bg: '#f1f5f9', icon: '📋' },
}

function timeAgo(date: Date): string {
  const diffMs = Date.now() - new Date(date).getTime()
  const diffMins = Math.floor(diffMs / 60000)
  if (diffMins < 1) return 'just now'
  if (diffMins < 60) return `${diffMins}m ago`
  const diffHrs = Math.floor(diffMins / 60)
  if (diffHrs < 24) return `${diffHrs}h ago`
  return `${Math.floor(diffHrs / 24)}d ago`
}

function AlertRow({ alert }: { alert: Alert }) {
  const [pending, startTransition] = useTransition()
  const badge = URGENCY_BADGE[alert.urgency] ?? URGENCY_BADGE.NORMAL
  const productName = alert.product?.name ?? alert.parsedProduct ?? 'Unknown product'
  const facilityName = alert.facility?.name ?? alert.parsedFacility ?? 'Unknown facility'

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        padding: '12px 0',
        borderBottom: '1px solid #f1f5f9',
      }}
    >
      <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
        <span
          style={{
            fontSize: '10px',
            fontWeight: 700,
            padding: '2px 6px',
            borderRadius: '4px',
            color: badge.color,
            background: badge.bg,
            whiteSpace: 'nowrap',
            marginTop: '1px',
          }}
        >
          {badge.icon} {badge.label}
        </span>
        <div>
          <p style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', margin: 0 }}>
            {productName} · {facilityName}
          </p>
          <p style={{ fontSize: '11px', color: '#94a3b8', margin: '2px 0 0' }}>
            {alert.referenceNumber} · {alert.participant.name}
          </p>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
        <span style={{ fontSize: '11px', color: '#94a3b8' }}>{timeAgo(alert.createdAt)}</span>
        <form action={() => startTransition(() => resolveStockoutAlert(alert.id))}>
          <button
            type="submit"
            disabled={pending}
            style={{
              fontSize: '11px',
              fontWeight: 600,
              padding: '4px 10px',
              borderRadius: '6px',
              border: '1px solid #e2e8f0',
              background: pending ? '#f8fafc' : '#fff',
              color: pending ? '#94a3b8' : '#475569',
              cursor: pending ? 'not-allowed' : 'pointer',
            }}
          >
            {pending ? 'Resolving…' : 'Resolve'}
          </button>
        </form>
      </div>
    </div>
  )
}

export function StockoutAlertsPanel({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0) return null

  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #e2e8f0',
        borderRadius: '16px',
        padding: '20px 24px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', margin: 0, letterSpacing: '-0.01em' }}>
          Stockout Alerts
        </h2>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: '99px',
            background: '#fef2f2',
            color: '#dc2626',
          }}
        >
          {alerts.length} open
        </span>
      </div>
      <div>
        {alerts.map((alert) => (
          <AlertRow key={alert.id} alert={alert} />
        ))}
      </div>
    </div>
  )
}
