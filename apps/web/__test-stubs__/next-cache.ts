// Stub for next/cache — replaces real package in vitest.
export function revalidatePath(_path: string) {}
export function revalidateTag(_tag: string) {}
// NOTE: unstable_cache is a no-op in tests — the wrapped function is called directly
// without any caching layer. This is intentional: unit tests assert the function's
// behaviour, not the caching mechanism itself.
export function unstable_cache<T>(fn: T): T { return fn }
