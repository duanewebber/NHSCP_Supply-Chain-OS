// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock react cache() so it is a transparent pass-through in test environment
vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return { ...actual, cache: (fn: unknown) => fn }
})

// Mock next/headers BEFORE importing the module under test
vi.mock('next/headers', () => ({
  headers: vi.fn(),
}))

// Mock prisma so getProgramme doesn't hit the DB
vi.mock('@/lib/prisma', () => ({
  prisma: { programme: { findUniqueOrThrow: vi.fn() } },
}))

describe('getProgrammeId', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns the programme ID when X-Programme-Id header is present', async () => {
    const { headers } = await import('next/headers')
    vi.mocked(headers).mockReturnValue({
      get: (name: string) => (name === 'X-Programme-Id' ? 'prog_rt75_2025' : null),
    } as ReturnType<typeof headers>)

    // Re-import to pick up fresh mock state
    const { getProgrammeId } = await import('../programme')
    expect(getProgrammeId()).toBe('prog_rt75_2025')
  })

  it('throws when X-Programme-Id header is missing', async () => {
    const { headers } = await import('next/headers')
    vi.mocked(headers).mockReturnValue({
      get: (_name: string) => null,
    } as ReturnType<typeof headers>)

    const { getProgrammeId } = await import('../programme')
    expect(() => getProgrammeId()).toThrow('X-Programme-Id header missing')
  })
})

describe('getProgramme', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('calls findUniqueOrThrow with the header programme ID and returns the result', async () => {
    const { headers } = await import('next/headers')
    const { prisma } = await import('@/lib/prisma')

    vi.mocked(headers).mockReturnValue({
      get: (name: string) => (name === 'X-Programme-Id' ? 'prog_rt75_2025' : null),
    } as ReturnType<typeof headers>)

    const mockProgramme = {
      id: 'prog_rt75_2025',
      name: 'National Health Sector Condom Programme',
      shortName: 'NHSCP',
      contractRef: 'RT75-2025',
    }
    vi.mocked(prisma.programme.findUniqueOrThrow).mockResolvedValue(mockProgramme as never)

    const { getProgramme } = await import('../programme')
    const result = await getProgramme()

    expect(prisma.programme.findUniqueOrThrow).toHaveBeenCalledWith({ where: { id: 'prog_rt75_2025' } })
    expect(result).toEqual(mockProgramme)
  })

  it('propagates Prisma errors when programme is not found', async () => {
    const { headers } = await import('next/headers')
    const { prisma } = await import('@/lib/prisma')

    vi.mocked(headers).mockReturnValue({
      get: (name: string) => (name === 'X-Programme-Id' ? 'prog_unknown' : null),
    } as ReturnType<typeof headers>)

    vi.mocked(prisma.programme.findUniqueOrThrow).mockRejectedValue(
      new Error('No Programme found')
    )

    const { getProgramme } = await import('../programme')
    await expect(getProgramme()).rejects.toThrow('No Programme found')
  })
})
