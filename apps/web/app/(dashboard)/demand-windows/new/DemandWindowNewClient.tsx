'use client'

import Link from 'next/link'
import { useState } from 'react'
import { createDemandWindow } from '../actions'
import { calculateAllocation } from '@/lib/allocation'

interface ParticipantOption {
  id: string
  name: string
  province: string
  type: string
}

interface DeclarationOption {
  id: string
  productName: string
  supplierName: string
  availableQty: number
}

interface ProgrammeOption {
  id: string
  name: string
  contractRef: string
}

interface DemandWindowNewClientProps {
  participants: ParticipantOption[]
  declarations: DeclarationOption[]
  programmes: ProgrammeOption[]
  defaultClosesValue: string
}

export default function DemandWindowNewClient({
  participants,
  declarations,
  programmes,
  defaultClosesValue,
}: DemandWindowNewClientProps) {
  const [totalAvailable, setTotalAvailable] = useState(0)
  const [notifyLevel, setNotifyLevel] = useState<'PROVINCE' | 'DISTRICT' | 'BOTH'>('PROVINCE')
  const [showAllocation, setShowAllocation] = useState(false)

  const filteredParticipants = participants.filter(
    (p) => notifyLevel === 'BOTH' || p.type === notifyLevel
  )

  const allocation =
    totalAvailable > 0 && filteredParticipants.length > 0
      ? calculateAllocation(
          totalAvailable,
          filteredParticipants.map((p) => p.id)
        )
      : []

  const allocationMap = Object.fromEntries(allocation.map((a) => [a.participantId, a.allocated]))

  return (
    <div className="space-y-5 max-w-xl">
      <div className="flex items-center gap-3">
        <Link href="/demand-windows" className="text-xs" style={{ color: '#64748b' }}>
          ← Demand Windows
        </Link>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>
          Open Demand Window
        </h1>
      </div>

      {declarations.length === 0 && (
        <div
          className="rounded-xl p-4 text-sm"
          style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e' }}
        >
          ⚠ No declarations in <strong>SABS Passed / In Transit</strong> status. Advance a
          declaration to that stage first.
        </div>
      )}

      <div className="bg-white rounded-xl p-6" style={{ border: '1px solid #e2e8f0' }}>
        <form action={createDemandWindow} className="space-y-4">
          {/* Stock declaration */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>
              Stock Declaration (SABS Passed) *
            </label>
            <select
              name="declarationId"
              required
              className="w-full px-3 py-2 text-sm border rounded-lg"
              style={{ borderColor: '#d1d5db' }}
            >
              <option value="">Select declaration…</option>
              {declarations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.supplierName} — {d.productName} — {d.availableQty.toLocaleString()} units
                </option>
              ))}
            </select>
          </div>

          {/* Programme */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>
              Programme *
            </label>
            <select
              name="programmeId"
              required
              className="w-full px-3 py-2 text-sm border rounded-lg"
              style={{ borderColor: '#d1d5db' }}
            >
              <option value="">Select programme…</option>
              {programmes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.contractRef ? ` (${p.contractRef})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Total available */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>
              Total Available (units) *
            </label>
            <input
              name="totalAvailable"
              type="number"
              required
              min={1}
              placeholder="e.g. 500000"
              value={totalAvailable || ''}
              onChange={(e) => setTotalAvailable(parseInt(e.target.value || '0', 10))}
              className="w-full px-3 py-2 text-sm border rounded-lg"
              style={{ borderColor: '#d1d5db' }}
            />
          </div>

          {/* Notify level */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>
              Notify Level *
            </label>
            <select
              name="notifyLevel"
              required
              value={notifyLevel}
              onChange={(e) => setNotifyLevel(e.target.value as typeof notifyLevel)}
              className="w-full px-3 py-2 text-sm border rounded-lg"
              style={{ borderColor: '#d1d5db' }}
            >
              <option value="PROVINCE">Province only — each province orders for its entire area</option>
              <option value="DISTRICT">Districts — each district orders independently</option>
              <option value="BOTH">Both — provinces AND districts get separate links</option>
            </select>
          </div>

          {/* Closing date */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>
              Order Deadline *
            </label>
            <input
              name="closesAt"
              type="datetime-local"
              required
              defaultValue={defaultClosesValue}
              className="w-full px-3 py-2 text-sm border rounded-lg"
              style={{ borderColor: '#d1d5db' }}
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>
              Notes (optional)
            </label>
            <textarea
              name="notes"
              rows={2}
              placeholder="Any additional information for participants…"
              className="w-full px-3 py-2 text-sm border rounded-lg"
              style={{ borderColor: '#d1d5db' }}
            />
          </div>

          {/* Allocation preview button */}
          {totalAvailable > 0 && filteredParticipants.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowAllocation(true)}
                className="text-xs font-semibold underline"
                style={{ color: '#1e6e25' }}
              >
                Preview allocation ({filteredParticipants.length} participants)
              </button>
            </div>
          )}

          {/* Hidden allocation JSON for server */}
          <input type="hidden" name="allocationJson" value={JSON.stringify(allocation)} />

          <div
            className="rounded-lg p-3 text-xs"
            style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534' }}
          >
            ⚡ Opening this window will immediately send email + WhatsApp notifications to all
            active participants at the selected notify level.
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold rounded-lg text-white"
              style={{ background: '#1e6e25' }}
              disabled={declarations.length === 0}
            >
              Open Window &amp; Notify
            </button>
            <Link
              href="/demand-windows"
              className="px-5 py-2 text-sm font-semibold rounded-lg"
              style={{ background: '#f1f5f9', color: '#475569' }}
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>

      {/* Allocation modal */}
      {showAllocation && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div
            className="bg-white rounded-2xl p-6 max-w-md w-full mx-4 max-h-[80vh] overflow-y-auto"
            style={{ border: '1px solid #e2e8f0' }}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold" style={{ color: '#0f172a' }}>
                Allocation Preview
              </h2>
              <button
                onClick={() => setShowAllocation(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>
            <p className="text-xs mb-3" style={{ color: '#64748b' }}>
              {totalAvailable.toLocaleString()} units distributed proportionally across{' '}
              {filteredParticipants.length} participants
            </p>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <th
                    className="text-left py-1.5 font-semibold"
                    style={{ color: '#94a3b8' }}
                  >
                    Participant
                  </th>
                  <th
                    className="text-left py-1.5 font-semibold"
                    style={{ color: '#94a3b8' }}
                  >
                    Province
                  </th>
                  <th
                    className="text-right py-1.5 font-semibold"
                    style={{ color: '#94a3b8' }}
                  >
                    Allocated
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredParticipants.map((p) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #f8fafc' }}>
                    <td className="py-1.5" style={{ color: '#1e293b' }}>
                      {p.name}
                    </td>
                    <td className="py-1.5" style={{ color: '#64748b' }}>
                      {p.province}
                    </td>
                    <td
                      className="py-1.5 text-right font-mono font-semibold"
                      style={{ color: '#0f172a' }}
                    >
                      {(allocationMap[p.id] ?? 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button
              onClick={() => setShowAllocation(false)}
              className="mt-4 w-full py-2 rounded-lg text-sm font-semibold text-white"
              style={{ background: '#1e6e25' }}
            >
              Looks good — close preview
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
