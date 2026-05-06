import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { createParticipant } from '../actions'

const SA_PROVINCES = [
  'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal',
  'Limpopo', 'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape',
]

export default async function NewParticipantPage() {
  const provinces = await prisma.participant.findMany({
    where: { type: 'PROVINCE', active: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  })

  return (
    <div className="max-w-lg">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/participants" className="text-xs" style={{ color: '#64748b' }}>← Participants</Link>
        <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Add Participant</h1>
      </div>

      <div className="bg-white rounded-xl p-6" style={{ border: '1px solid #e2e8f0' }}>
        <form action={createParticipant} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Type *</label>
              <select name="type" required className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }}>
                <option value="PROVINCE">Province</option>
                <option value="DISTRICT">District</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Province *</label>
              <select name="province" required className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }}>
                <option value="">Select…</option>
                {SA_PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Name *</label>
            <input name="name" type="text" required placeholder="e.g. Gauteng Province Health" className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Parent Province (for Districts)</label>
            <select name="parentId" className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }}>
              <option value="">None</option>
              {provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Contact Person *</label>
            <input name="contactName" type="text" required placeholder="Full name" className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>Email</label>
              <input name="contactEmail" type="email" placeholder="contact@province.gov.za" className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: '#374151' }}>WhatsApp / Phone</label>
              <input name="contactPhone" type="tel" placeholder="+27 82 000 0000" className="w-full px-3 py-2 text-sm border rounded-lg" style={{ borderColor: '#d1d5db' }} />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="submit" className="px-5 py-2 text-sm font-semibold rounded-lg text-white" style={{ background: '#1e6e25' }}>
              Add Participant
            </button>
            <Link href="/participants" className="px-5 py-2 text-sm font-semibold rounded-lg" style={{ background: '#f1f5f9', color: '#475569' }}>
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
