import type { Role } from '@creativeflow/shared'

export type Permission =
  | 'org:manage'
  | 'member:manage'
  | 'workspace:manage'
  | 'project:create'
  | 'project:edit'
  | 'project:archive'
  | 'content:create'
  | 'content:edit'
  | 'task:create'
  | 'task:assign'
  | 'task:update'
  | 'workflow:advance'
  | 'workflow:approve'
  | 'workflow:manage'
  | 'media:upload'
  | 'review:submit'
  | 'review:decide'
  | 'calendar:schedule'
  | 'analytics:read'
  | 'report:export'
  | 'audit:read'
  | 'notification:manage'

export const ROLE_RANK: Record<Role, number> = {
  owner: 6,
  admin: 5,
  manager: 4,
  reviewer: 3,
  creator: 2,
  editor: 1,
}

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: [
    'org:manage',
    'member:manage',
    'workspace:manage',
    'project:create',
    'project:edit',
    'project:archive',
    'content:create',
    'content:edit',
    'task:create',
    'task:assign',
    'task:update',
    'workflow:advance',
    'workflow:approve',
    'workflow:manage',
    'media:upload',
    'review:submit',
    'review:decide',
    'calendar:schedule',
    'analytics:read',
    'report:export',
    'audit:read',
    'notification:manage',
  ],
  admin: [
    'member:manage',
    'workspace:manage',
    'project:create',
    'project:edit',
    'project:archive',
    'content:create',
    'content:edit',
    'task:create',
    'task:assign',
    'task:update',
    'workflow:advance',
    'workflow:approve',
    'workflow:manage',
    'media:upload',
    'review:submit',
    'review:decide',
    'calendar:schedule',
    'analytics:read',
    'report:export',
    'audit:read',
    'notification:manage',
  ],
  manager: [
    'project:create',
    'project:edit',
    'content:create',
    'content:edit',
    'task:create',
    'task:assign',
    'task:update',
    'workflow:advance',
    'workflow:approve',
    'review:decide',
    'calendar:schedule',
    'analytics:read',
    'report:export',
  ],
  reviewer: [
    'workflow:approve',
    'review:submit',
    'review:decide',
    'analytics:read',
    'report:export',
  ],
  creator: [
    'content:create',
    'content:edit',
    'task:update',
    'workflow:advance',
    'media:upload',
    'review:submit',
    'analytics:read',
  ],
  editor: ['task:update', 'workflow:advance', 'media:upload', 'review:submit'],
}

export function hasPermission(role: string, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role as Role]
  if (!perms) return false
  return perms.includes(permission)
}

export function getPermissionsForRole(role: string): readonly Permission[] {
  return ROLE_PERMISSIONS[role as Role] ?? []
}

/**
 * Prevents privilege escalation: an actor cannot assign a role equal to or higher than their own,
 * unless the actor is the organization owner.
 */
export function canAssignRole(actorRole: string, targetRole: string): boolean {
  const actorRank = ROLE_RANK[actorRole as Role] ?? 0
  const targetRank = ROLE_RANK[targetRole as Role] ?? 0
  if (actorRank === 0 || targetRank === 0) return false
  if (actorRole === 'owner') return true
  return actorRank > targetRank
}
