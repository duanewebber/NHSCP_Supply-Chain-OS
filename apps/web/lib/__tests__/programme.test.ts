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
