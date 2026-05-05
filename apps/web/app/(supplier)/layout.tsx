import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

export default async function SupplierLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const profile = await prisma.userProfile.findUnique({ where: { id: user.id } })

  if (!profile || profile.role !== 'SUPPLIER_ADMIN') redirect('/login')
  if (!profile.supplierId) redirect('/login')

  return <>{children}</>
}
