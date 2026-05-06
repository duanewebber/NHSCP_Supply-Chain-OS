import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { createDemandWindow } from '../actions'

export default async function NewDemandWindowPage() {
  const [declarations, programmes] = await Promise.all([
    prisma.supplierStockDeclaration.findMany({
      where: { pipelineStatus: 'SABS_PASSED_TRANSIT' },
      include: { product: true, supplier: true },
      orderBy: { declaredAt: 'desc' },
    }),
    prisma.programme.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, contractRef: true },
    }),
  ])

  const defaultCloses = new Date(Date.now() + 72 * 60 * 60 * 1000)
  const defaultClosesValue = defaultCloses.toISOString().slice(0, 16)

  return (
    <div className="space-y-5 max-w-xl">
      <div className="flex items-center gap-3">
        <Link href="/demand-windows" className="text-xs" style={{ color: '#64748b' }}>← Demand Windows</Link>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Open Demand Window</h1>
      </div>

      {declarations.length === 0 && (
        <div className="rounded-xl p-4 text-sm" style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e' }}>
          ⚠ No declarations in <strong>SABS Passed / In Transit</strong> status. Advance a declaration to that stage first.
        </div>
      )}

      <div className="bg-white rounded-xl p-6" style={{ border: '1px solid #e2e8f0' }}>
        <form action={createDemandWindow} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Stock Declaration (SABS Passed) *</label>
            <select name="declarationId" required className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }}>
              <option value="">Select declaration…</option>
              {declarations.map(d => (
                <option key={d.id} value={d.id}>
                  {d.supplier.name} — {d.product.name} — {d.quantityUnits.toLocaleString()} units
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Programme *</label>
            <select name="programmeId" required className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }}>
              <option value="">Select programme…</option>
              {programmes.map(p => (
                <option key={p.id} value={p.id}>{p.name}{p.contractRef ? ` (${p.contractRef})` : ''}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Total Available (units) *</label>
            <input name="totalAvailable" type="number" required min={1} placeholder="e.g. 500000"
              className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Notify Level *</label>
            <select name="notifyLevel" required className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }}>
              <option value="PROVINCE">Province only — each province orders for its entire area</option>
              <option value="DISTRICT">Districts — each district orders independently</option>
              <option value="BOTH">Both — provinces AND districts get separate links</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Order Deadline *</label>
            <input name="closesAt" type="datetime-local" required defaultValue={defaultClosesValue}
              className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Notes (optional)</label>
            <textarea name="notes" rows={2} placeholder="Any additional information for participants…"
              className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
          </div>

          <div className="rounded-lg p-3 text-xs" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534' }}>
            ⚡ Opening this window will immediately send email + WhatsApp notifications to all active participants at the selected notify level.
          </div>

          <div className="flex gap-3 pt-2">
            <button type="submit" className="px-5 py-2 text-sm font-semibold rounded-lg text-white" style={{ background: '#1e6e25' }}
              disabled={declarations.length === 0}>
              Open Window &amp; Notify
            </button>
            <Link href="/demand-windows" className="px-5 py-2 text-sm font-semibold rounded-lg" style={{ background: '#f1f5f9', color: '#475569' }}>
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
