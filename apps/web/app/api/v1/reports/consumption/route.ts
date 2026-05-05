import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })

  const logs = await prisma.consumptionLog.findMany({
    include: {
      facility: { include: { district: true } },
      product: true,
    },
    orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }, { facility: { name: 'asc' } }],
  })

  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

  const rows = [
    ['Period', 'Year', 'Month', 'Facility Code', 'Facility', 'District', 'Product', 'SKU', 'Quantity Consumed', 'Notes', 'Recorded By', 'Logged At'],
    ...logs.map((l) => [
      `${MONTHS[l.periodMonth - 1]} ${l.periodYear}`,
      l.periodYear,
      l.periodMonth,
      l.facility.facilityCode,
      l.facility.name,
      l.facility.district.name,
      l.product.name,
      l.product.sku,
      l.quantityConsumed,
      l.notes ?? '',
      l.recordedBy,
      l.createdAt.toISOString(),
    ]),
  ]

  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
  const date = new Date().toISOString().split('T')[0]

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="nhscp-consumption-${date}.csv"`,
    },
  })
}
