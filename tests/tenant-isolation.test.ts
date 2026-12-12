import { describe, expect, it } from 'vitest'
import app from '../apps/api/src/app'

describe('API v1 Security & Tenant Isolation', () => {
  it('rejects unauthenticated access to protected organization endpoints', async () => {
    const res = await app.request('/api/v1/organizations')
    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.success).toBe(false)
    expect(body.error.code).toBe('UNAUTHORIZED')
  })

  it('rejects unauthenticated access to tenant projects endpoint', async () => {
    const res = await app.request('/api/v1/orgs/org-123/projects')
    expect(res.status).toBe(401)
  })
})
