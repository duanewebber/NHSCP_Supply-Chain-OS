// Stub for next/headers — replaces real package in vitest to avoid Node v25 hang.
// Per-test vi.mock('next/headers', ...) calls override this stub as normal.
export function headers() {
  return { get: () => null, getAll: () => [] }
}
export function cookies() {
  return { get: () => null, set: () => {}, getAll: () => [] }
}
