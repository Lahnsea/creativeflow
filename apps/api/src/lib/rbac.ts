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
  | 'media:upload'
  | 'review:submit'
  | 'review:decide'
  | 'calendar:schedule'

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
    'media:upload',
    'review:submit',
    'review:decide',
    'calendar:schedule',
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
    'media:upload',
    'review:submit',
    'review:decide',
    'calendar:schedule',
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
  ],
  creator: [
    'content:create',
    'content:edit',
    'task:update',
    'workflow:advance',
    'media:upload',
    'review:submit',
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
