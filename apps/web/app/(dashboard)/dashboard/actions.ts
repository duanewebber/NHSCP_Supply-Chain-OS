'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { resolveStockoutAlert as resolveAlert } from '@/lib/stockout'

export async function resolveStockoutAlert(id: string): Promise<void> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorised')

  await resolveAlert(id, user.email ?? user.id)
  revalidatePath('/dashboard')
}
