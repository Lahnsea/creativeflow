import { describe, expect, it } from 'vitest'
import { hasPermission } from '../apps/api/src/lib/rbac'

describe('Granular RBAC Permissions', () => {
  it('grants owner full access including org:manage', () => {
    expect(hasPermission('owner', 'org:manage')).toBe(true)
    expect(hasPermission('owner', 'member:manage')).toBe(true)
    expect(hasPermission('owner', 'review:decide')).toBe(true)
  })

  it('prevents admin from org:manage but allows member:manage and project:create', () => {
    expect(hasPermission('admin', 'org:manage')).toBe(false)
    expect(hasPermission('admin', 'member:manage')).toBe(true)
    expect(hasPermission('admin', 'project:create')).toBe(true)
  })

  it('restricts creator and editor from approving reviews or managing members', () => {
    expect(hasPermission('creator', 'content:create')).toBe(true)
    expect(hasPermission('creator', 'review:decide')).toBe(false)
    expect(hasPermission('editor', 'media:upload')).toBe(true)
    expect(hasPermission('editor', 'project:create')).toBe(false)
    expect(hasPermission('editor', 'member:manage')).toBe(false)
  })
})
