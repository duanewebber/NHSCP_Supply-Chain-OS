import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { toggleParticipant } from './actions'

export default async function ParticipantsPage() {
  const participants = await prisma.participant.findMany({
    orderBy: [{ type: 'asc' }, { province: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { orders: true } } },
  })

  const provinces = participants.filter(p => p.type === 'PROVINCE')
  const districts = participants.filter(p => p.type === 'DISTRICT')

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Participants</h1>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
            Provinces and districts that receive demand window notifications
          </p>
        </div>
        <Link
          href="/participants/new"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white"
          style={{ background: '#1e6e25' }}
        >
          + Add Participant
        </Link>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Provinces', count: provinces.length, active: provinces.filter(p => p.active).length },
          { label: 'Districts', count: districts.length, active: districts.filter(p => p.active).length },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl p-4" style={{ border: '1px solid #e2e8f0' }}>
            <p className="text-xs font-medium uppercase tracking-wide" style={{ color: '#94a3b8' }}>{s.label}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: '#0f172a' }}>{s.count}</p>
            <p className="text-xs mt-0.5" style={{ color: '#94a3b8' }}>{s.active} active</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
              {['Name', 'Type', 'Province', 'Contact', 'Orders', 'Status', ''].map(h => (
                <th key={h} scope="col" className="text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8', background: '#f8fafc' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {participants.map((p, i) => (
              <tr key={p.id} style={{ borderBottom: i < participants.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                <td className="px-4 py-2.5 font-medium text-xs" style={{ color: '#1e293b' }}>{p.name}</td>
                <td className="px-4 py-2.5">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${p.type === 'PROVINCE' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'}`}>
                    {p.type}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-xs" style={{ color: '#64748b' }}>{p.province}</td>
                <td className="px-4 py-2.5 text-xs" style={{ color: '#64748b' }}>
                  <p>{p.contactName}</p>
                  {p.contactEmail && <p className="text-[10px]" style={{ color: '#94a3b8' }}>{p.contactEmail}</p>}
                </td>
                <td className="px-4 py-2.5 text-xs font-mono" style={{ color: '#64748b' }}>{p._count.orders}</td>
                <td className="px-4 py-2.5">
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${p.active ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                    {p.active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <form action={toggleParticipant}>
                    <input type="hidden" name="id" value={p.id} />
                    <button type="submit" className="text-[10px] font-medium" style={{ color: '#64748b' }}>
                      {p.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {participants.length === 0 && (
          <div className="px-4 py-10 text-center text-sm" style={{ color: '#94a3b8' }}>
            No participants yet.{' '}
            <Link href="/participants/new" className="text-blue-600 underline">Add the first one.</Link>
          </div>
        )}
      </div>
    </div>
  )
}
