import type { MiddlewareHandler } from 'hono'
import { fail } from '../lib/response'

interface RateLimitOptions {
  windowMs: number
  max: number
}

const store = new Map<string, { count: number; resetAt: number }>()

export function rateLimit(options: RateLimitOptions): MiddlewareHandler {
  return async (c, next) => {
    const ip =
      c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
      c.req.header('x-real-ip') ??
      'local'
    const key = `${ip}:${c.req.path}`
    const now = Date.now()
    const entry = store.get(key)

    if (!entry || entry.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + options.windowMs })
      await next()
      return
    }

    if (entry.count >= options.max) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000)
      c.header('Retry-After', String(retryAfter))
      return fail(
        c,
        'RATE_LIMITED',
        'Terlalu banyak percobaan. Silakan coba lagi beberapa saat.',
        429
      )
    }

    entry.count += 1
    await next()
  }
}
