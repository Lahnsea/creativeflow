import { Hono } from 'hono'
import { and, count, desc, eq, inArray, ne } from 'drizzle-orm'
import { db } from '@creativeflow/database'
import {
  auditLogs,
  contentItems,
  projects,
  reviews,
  tasks,
} from '@creativeflow/database/schema'
import { ok } from '../../lib/response'
import { requireAuth, requireOrgMember, type AuthVariables } from '../../middleware/tenant'

const dashboardRoute = new Hono<{ Variables: AuthVariables }>()

dashboardRoute.use('/*', requireAuth, requireOrgMember)

// GET /api/v1/orgs/:orgId/dashboard/overview
dashboardRoute.get('/overview', async (c) => {
  const organizationId = c.get('organizationId')

  const [
    [activeProjectsRow],
    [totalContentRow],
    [inProductionRow],
    [incompleteTasksRow],
    [pendingReviewRow],
    upcomingDeadlines,
    recentActivities,
  ] = await Promise.all([
    db
      .select({ value: count() })
      .from(projects)
      .where(and(eq(projects.organizationId, organizationId), eq(projects.status, 'active'))),
    db
      .select({ value: count() })
      .from(contentItems)
      .where(eq(contentItems.organizationId, organizationId)),
    db
      .select({ value: count() })
      .from(contentItems)
      .where(
        and(
          eq(contentItems.organizationId, organizationId),
          inArray(contentItems.stage, ['SCRIPTING', 'PRODUCTION', 'EDITING', 'REVISION'])
        )
      ),
    db
      .select({ value: count() })
      .from(tasks)
      .where(and(eq(tasks.organizationId, organizationId), ne(tasks.status, 'done'))),
    db
      .select({ value: count() })
      .from(reviews)
      .where(and(eq(reviews.organizationId, organizationId), eq(reviews.decision, 'pending'))),
    db
      .select({
        id: contentItems.id,
        title: contentItems.title,
        platform: contentItems.platform,
        stage: contentItems.stage,
        deadline: contentItems.deadline,
      })
      .from(contentItems)
      .where(eq(contentItems.organizationId, organizationId))
      .orderBy(contentItems.deadline)
      .limit(5),
    db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.organizationId, organizationId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(8),
  ])

  return ok(c, {
    metrics: {
      activeProjects: Number(activeProjectsRow?.value ?? 0),
      totalContent: Number(totalContentRow?.value ?? 0),
      inProductionContent: Number(inProductionRow?.value ?? 0),
      incompleteTasks: Number(incompleteTasksRow?.value ?? 0),
      pendingReviews: Number(pendingReviewRow?.value ?? 0),
    },
    upcomingDeadlines,
    recentActivities,
  })
})

export default dashboardRoute
