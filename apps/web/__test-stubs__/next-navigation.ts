// Stub for next/navigation — replaces real package in vitest.
export function redirect(url: string): never {
  throw Object.assign(new Error(`NEXT_REDIRECT: ${url}`), { digest: 'NEXT_REDIRECT' })
}
export function useRouter() { return { push: () => {}, replace: () => {}, refresh: () => {} } }
export function usePathname() { return '/' }
export function useSearchParams() { return new URLSearchParams() }
export function notFound(): never { throw new Error('NEXT_NOT_FOUND') }
