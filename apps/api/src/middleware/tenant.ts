import { and, eq } from 'drizzle-orm'
import type { MiddlewareHandler } from 'hono'
import { db } from '@creativeflow/database'
import { member } from '@creativeflow/database/schema'
import { auth } from '../lib/auth'
import { hasPermission, type Permission } from '../lib/rbac'
import { fail } from '../lib/response'

export type AuthVariables = {
  user: { id: string; name: string; email: string }
  session: { id: string; userId: string; activeOrganizationId?: string | null }
  organizationId: string
  memberRole: string
}

export const requireAuth: MiddlewareHandler<{ Variables: AuthVariables }> = async (c, next) => {
  const sessionData = await auth.api.getSession({
    headers: c.req.raw.headers,
  })

  if (!sessionData?.user || !sessionData?.session) {
    return fail(c, 'UNAUTHORIZED', 'Sesi tidak valid atau sudah berakhir.', 401)
  }

  c.set('user', sessionData.user)
  c.set('session', sessionData.session)
  await next()
}

export const requireOrgMember: MiddlewareHandler<{ Variables: AuthVariables }> = async (
  c,
  next
) => {
  const user = c.get('user')
  const orgId = c.req.param('orgId') ?? c.req.header('x-organization-id')

  if (!orgId) {
    return fail(c, 'ORG_REQUIRED', 'ID organisasi wajib disertakan.', 400)
  }

  const [membership] = await db
    .select()
    .from(member)
    .where(and(eq(member.organizationId, orgId), eq(member.userId, user.id)))
    .limit(1)

  if (!membership) {
    return fail(c, 'FORBIDDEN', 'Anda bukan anggota dari organisasi ini.', 403)
  }

  c.set('organizationId', orgId)
  c.set('memberRole', membership.role)
  await next()
}

export function requirePermission(
  permission: Permission
): MiddlewareHandler<{ Variables: AuthVariables }> {
  return async (c, next) => {
    const role = c.get('memberRole')
    if (!hasPermission(role, permission)) {
      return fail(
        c,
        'PERMISSION_DENIED',
        `Role '${role}' tidak memiliki izin '${permission}'.`,
        403
      )
    }
    await next()
  }
}
