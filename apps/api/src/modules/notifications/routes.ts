import { Hono } from 'hono'
import { and, desc, eq } from 'drizzle-orm'
import { db } from '@creativeflow/database'
import { notifications } from '@creativeflow/database/schema'
import { fail, ok } from '../../lib/response'
import { requireAuth, requireOrgMember, type AuthVariables } from '../../middleware/tenant'

const notificationsRoute = new Hono<{ Variables: AuthVariables }>()

notificationsRoute.use('/*', requireAuth, requireOrgMember)

// GET /api/v1/orgs/:orgId/notifications
notificationsRoute.get('/', async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')

  const rows = await db
    .select()
    .from(notifications)
    .where(
      and(eq(notifications.organizationId, organizationId), eq(notifications.userId, currentUser.id))
    )
    .orderBy(desc(notifications.createdAt))
    .limit(20)

  return ok(c, rows)
})

// PATCH /api/v1/orgs/:orgId/notifications/:id/read
notificationsRoute.patch('/:id/read', async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const id = c.req.param('id')

  const [updated] = await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(
        eq(notifications.id, id),
        eq(notifications.organizationId, organizationId),
        eq(notifications.userId, currentUser.id)
      )
    )
    .returning()

  if (!updated) {
    return fail(c, 'NOT_FOUND', 'Notifikasi tidak ditemukan.', 404)
  }

  return ok(c, updated)
})

// PATCH /api/v1/orgs/:orgId/notifications/read-all
notificationsRoute.patch('/read-all', async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')

  await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(eq(notifications.organizationId, organizationId), eq(notifications.userId, currentUser.id))
    )

  return ok(c, { markedAllRead: true })
})

export default notificationsRoute
