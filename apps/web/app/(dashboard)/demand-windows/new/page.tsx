import { prisma } from '@/lib/prisma'
import DemandWindowNewClient from './DemandWindowNewClient'

export default async function NewDemandWindowPage() {
  const defaultCloses = new Date(Date.now() + 72 * 60 * 60 * 1000)
  const defaultClosesValue = defaultCloses.toISOString().slice(0, 16)

  const [participants, declarations, programmes] = await Promise.all([
    prisma.participant.findMany({
      where: { active: true },
      select: { id: true, name: true, province: true, type: true },
      orderBy: [{ type: 'asc' }, { province: 'asc' }, { name: 'asc' }],
    }),
    prisma.supplierStockDeclaration.findMany({
      where: { pipelineStatus: 'SABS_PASSED_TRANSIT' },
      include: { product: true, supplier: true },
      orderBy: { declaredAt: 'desc' },
    }),
    prisma.programme.findMany({
      where: { status: { in: ['ACTIVE', 'DRAFT'] } },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, contractRef: true },
    }),
  ])

  return (
    <DemandWindowNewClient
      participants={participants}
      declarations={declarations.map((d) => ({
        id: d.id,
        productName: d.product.name,
        supplierName: d.supplier.name,
        availableQty: d.quantityUnits,
      }))}
      programmes={programmes}
      defaultClosesValue={defaultClosesValue}
    />
  )
}
