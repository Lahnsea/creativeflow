import { describe, expect, it } from 'vitest'
import app from '../apps/api/src/app'

describe('Auth Rate Limiter', () => {
  it('blocks excess requests to /api/auth/* with 429', async () => {
    const ipHeader = { 'x-forwarded-for': '198.51.100.77' }

    for (let i = 0; i < 30; i++) {
      const res = await app.request('/api/auth/get-session', { headers: ipHeader })
      expect(res.status).not.toBe(429)
    }

    const blocked = await app.request('/api/auth/get-session', { headers: ipHeader })
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('Retry-After')).toBeTruthy()
  })
})
