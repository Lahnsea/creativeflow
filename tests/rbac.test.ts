import { describe, expect, it } from 'vitest'
import { canAssignRole, hasPermission } from '../apps/api/src/lib/rbac'

describe('Granular RBAC Permissions & Hierarchy', () => {
  it('grants owner full access including org:manage and audit:read', () => {
    expect(hasPermission('owner', 'org:manage')).toBe(true)
    expect(hasPermission('owner', 'member:manage')).toBe(true)
    expect(hasPermission('owner', 'review:decide')).toBe(true)
    expect(hasPermission('owner', 'audit:read')).toBe(true)
    expect(hasPermission('owner', 'report:export')).toBe(true)
  })

  it('grants reviewer review & export permissions without project/member management', () => {
    expect(hasPermission('reviewer', 'review:decide')).toBe(true)
    expect(hasPermission('reviewer', 'workflow:approve')).toBe(true)
    expect(hasPermission('reviewer', 'report:export')).toBe(true)
    expect(hasPermission('reviewer', 'member:manage')).toBe(false)
    expect(hasPermission('reviewer', 'project:create')).toBe(false)
  })

  it('prevents privilege escalation when assigning roles', () => {
    expect(canAssignRole('owner', 'admin')).toBe(true)
    expect(canAssignRole('admin', 'owner')).toBe(false)
    expect(canAssignRole('admin', 'admin')).toBe(false)
    expect(canAssignRole('admin', 'manager')).toBe(true)
    expect(canAssignRole('manager', 'admin')).toBe(false)
    expect(canAssignRole('creator', 'editor')).toBe(true)
    expect(canAssignRole('editor', 'creator')).toBe(false)
  })
})
