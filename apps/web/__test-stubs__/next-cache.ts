// Stub for next/cache — replaces real package in vitest.
export function revalidatePath(_path: string) {}
export function revalidateTag(_tag: string) {}
export function unstable_cache<T>(fn: T): T { return fn }
