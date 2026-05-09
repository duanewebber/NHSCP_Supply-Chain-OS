'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/auth/requireAdmin'

export interface ImportRow {
  name: string
  province: string
  district: string
  contactPhone: string
  email: string
}

export interface ImportResult {
  created: number
  updated: number
  skipped: number
  errors: string[]
}

export async function importParticipants(rows: ImportRow[]): Promise<ImportResult> {
  await requireAdmin()

  if (rows.length > 500) {
    return { created: 0, updated: 0, skipped: rows.length, errors: ['Too many rows. Maximum 500 per import.'] }
  }

  const result: ImportResult = { created: 0, updated: 0, skipped: 0, errors: [] }

  for (const row of rows) {
    const name = row.name.trim()
    if (!name) {
      result.errors.push(`Row skipped: empty name`)
      result.skipped++
      continue
    }
    if (!row.province.trim()) {
      result.errors.push(`${name}: missing province`)
      result.skipped++
      continue
    }

    // Determine type from district column
    const type: 'PROVINCE' | 'DISTRICT' = row.district?.trim() ? 'DISTRICT' : 'PROVINCE'

    try {
      const existing = await prisma.participant.findFirst({
        where: { name: { equals: name, mode: 'insensitive' } },
      })

      if (existing) {
        await prisma.participant.update({
          where: { id: existing.id },
          data: {
            province: row.province.trim(),
            contactPhone: row.contactPhone.trim() || null,
            contactEmail: row.email.trim() || null,
          },
        })
        result.updated++
      } else {
        await prisma.participant.create({
          data: {
            name,
            type,
            province: row.province.trim(),
            contactName: name, // default contactName to participant name
            contactPhone: row.contactPhone.trim() || null,
            contactEmail: row.email.trim() || null,
          },
        })
        result.created++
      }
    } catch (err) {
      result.errors.push(`${name}: ${err instanceof Error ? err.message : 'unknown error'}`)
      result.skipped++
    }
  }

  revalidatePath('/participants')
  return result
}
