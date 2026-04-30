import { prisma } from '@/lib/prisma'

export default async function FacilitiesPage() {
  const facilities = await prisma.healthFacility.findMany({
    orderBy: [{ districtId: 'asc' }, { name: 'asc' }],
    include: { district: true },
    take: 50,
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Facilities</h1>
        <span className="text-sm text-gray-500">{facilities.length} onboarded</span>
      </div>

      <div className="bg-white rounded-2xl shadow-card border border-surface-border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-surface-border bg-surface-muted">
              <th className="text-left px-4 py-3 font-medium text-gray-500">Facility</th>
              <th className="text-left px-4 py-3 font-medium text-gray-500">Type</th>
              <th className="text-left px-4 py-3 font-medium text-gray-500">District</th>
              <th className="text-left px-4 py-3 font-medium text-gray-500">Code</th>
              <th className="text-left px-4 py-3 font-medium text-gray-500">Tier</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {facilities.map(f => (
              <tr key={f.id} className="hover:bg-surface-muted transition-colors">
                <td className="px-4 py-3 font-medium text-gray-900">{f.name}</td>
                <td className="px-4 py-3 text-gray-600">
                  {f.type.replace(/_/g, ' ')}
                </td>
                <td className="px-4 py-3 text-gray-600">{f.district.name}</td>
                <td className="px-4 py-3 text-gray-400 font-mono text-xs">{f.facilityCode}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                    f.tier === 'PRIORITY' ? 'bg-brand-100 text-brand-700' :
                    f.tier === 'REMOTE'   ? 'bg-amber-100 text-amber-700' :
                                            'bg-gray-100 text-gray-600'
                  }`}>
                    {f.tier}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
