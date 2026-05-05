import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })

  const orders = await prisma.order.findMany({
    include: {
      facility: { include: { district: true } },
      lines: { include: { product: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  const rows: (string | number | null)[][] = [
    ['Order Ref', 'Status', 'Facility Code', 'Facility', 'District', 'Product', 'SKU', 'Quantity Requested', 'Quantity Allocated', 'Submitted At', 'Approved At', 'Required By', 'Created At'],
  ]

  for (const order of orders) {
    if (order.lines.length === 0) {
      rows.push([
        order.orderRef, order.status,
        order.facility.facilityCode, order.facility.name, order.facility.district.name,
        '', '', '', '',
        order.submittedAt?.toISOString() ?? '',
        order.approvedAt?.toISOString() ?? '',
        order.requiredBy?.toISOString() ?? '',
        order.createdAt.toISOString(),
      ])
    } else {
      for (const line of order.lines) {
        rows.push([
          order.orderRef, order.status,
          order.facility.facilityCode, order.facility.name, order.facility.district.name,
          line.product.name, line.product.sku,
          line.quantityRequested, line.quantityAllocated,
          order.submittedAt?.toISOString() ?? '',
          order.approvedAt?.toISOString() ?? '',
          order.requiredBy?.toISOString() ?? '',
          order.createdAt.toISOString(),
        ])
      }
    }
  }

  const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const date = new Date().toISOString().split('T')[0]

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="nhscp-orders-${date}.csv"`,
    },
  })
}
