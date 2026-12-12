import { Hono } from 'hono'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@creativeflow/database'
import { contentItems, projects } from '@creativeflow/database/schema'
import { PLATFORMS } from '@creativeflow/shared'
import { fail, ok } from '../../lib/response'
import {
  requireAuth,
  requireOrgMember,
  requirePermission,
  type AuthVariables,
} from '../../middleware/tenant'

const calendarRoute = new Hono<{ Variables: AuthVariables }>()

calendarRoute.use('/*', requireAuth, requireOrgMember)

const scheduleSchema = z.object({
  scheduledAt: z.string(),
  platform: z.enum(PLATFORMS).optional(),
  publicationStatus: z.enum(['unscheduled', 'scheduled', 'published']).default('scheduled'),
  manualViews: z.number().int().nonnegative().optional(),
  manualEngagement: z.number().int().nonnegative().optional(),
})

// GET /api/v1/orgs/:orgId/calendar
calendarRoute.get('/', async (c) => {
  const organizationId = c.get('organizationId')
  const platform = c.req.query('platform')

  const conditions = [eq(contentItems.organizationId, organizationId)]
  if (platform && platform !== 'all') {
    conditions.push(eq(contentItems.platform, platform))
  }

  const rows = await db
    .select({
      id: contentItems.id,
      title: contentItems.title,
      projectName: projects.name,
      platform: contentItems.platform,
      contentType: contentItems.contentType,
      stage: contentItems.stage,
      scheduledAt: contentItems.scheduledAt,
      publishedAt: contentItems.publishedAt,
      publicationStatus: contentItems.publicationStatus,
      manualViews: contentItems.manualViews,
      manualEngagement: contentItems.manualEngagement,
    })
    .from(contentItems)
    .leftJoin(projects, eq(contentItems.projectId, projects.id))
    .where(and(...conditions))
    .orderBy(contentItems.scheduledAt)

  return ok(c, rows)
})

// PATCH /api/v1/orgs/:orgId/calendar/:contentId/schedule
calendarRoute.patch('/:contentId/schedule', requirePermission('calendar:schedule'), async (c) => {
  const organizationId = c.get('organizationId')
  const contentId = c.req.param('contentId')
  const body = await c.req.json()
  const parsed = scheduleSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data jadwal publikasi tidak valid.', 400)
  }

  const [updated] = await db
    .update(contentItems)
    .set({
      scheduledAt: new Date(parsed.data.scheduledAt),
      publicationStatus: parsed.data.publicationStatus,
      ...(parsed.data.platform ? { platform: parsed.data.platform } : {}),
      ...(parsed.data.manualViews !== undefined ? { manualViews: parsed.data.manualViews } : {}),
      ...(parsed.data.manualEngagement !== undefined
        ? { manualEngagement: parsed.data.manualEngagement }
        : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(contentItems.id, contentId), eq(contentItems.organizationId, organizationId)))
    .returning()

  if (!updated) {
    return fail(c, 'NOT_FOUND', 'Konten tidak ditemukan.', 404)
  }

  return ok(c, updated)
})

// GET /api/v1/orgs/:orgId/calendar/export — Simple CSV report export
calendarRoute.get('/export', requirePermission('report:export'), async (c) => {
  const organizationId = c.get('organizationId')
  const rows = await db
    .select({
      title: contentItems.title,
      platform: contentItems.platform,
      stage: contentItems.stage,
      publicationStatus: contentItems.publicationStatus,
      scheduledAt: contentItems.scheduledAt,
      manualViews: contentItems.manualViews,
      manualEngagement: contentItems.manualEngagement,
    })
    .from(contentItems)
    .where(eq(contentItems.organizationId, organizationId))

  const header = 'Title,Platform,Stage,PublicationStatus,ScheduledAt,ManualViews,ManualEngagement'
  const lines = rows.map(
    (r) =>
      `"${r.title.replace(/"/g, '""')}",${r.platform},${r.stage},${r.publicationStatus},${
        r.scheduledAt ? r.scheduledAt.toISOString() : ''
      },${r.manualViews},${r.manualEngagement}`
  )
  const csv = [header, ...lines].join('\n')

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="creativeflow-report.csv"',
    },
  })
})

export default calendarRoute
