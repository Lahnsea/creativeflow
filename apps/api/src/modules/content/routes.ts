import { Hono } from 'hono'
import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@creativeflow/database'
import {
  auditLogs,
  contentBriefs,
  contentItems,
  projects,
  statusHistories,
  workflowStages,
} from '@creativeflow/database/schema'
import {
  CONTENT_TYPES,
  PLATFORMS,
  WORKFLOW_STAGES,
  type WorkflowStage,
} from '@creativeflow/shared'
import { fail, ok } from '../../lib/response'
import { canTransitionStage } from '../../lib/workflow'
import {
  requireAuth,
  requireOrgMember,
  requirePermission,
  type AuthVariables,
} from '../../middleware/tenant'

const contentRoute = new Hono<{ Variables: AuthVariables }>()

contentRoute.use('/*', requireAuth, requireOrgMember)

const createContentSchema = z.object({
  projectId: z.string().uuid(),
  title: z.string().min(2).max(160),
  productName: z.string().nullable().optional(),
  platform: z.enum(PLATFORMS).default('tiktok'),
  contentType: z.enum(CONTENT_TYPES).default('product_promotion'),
  deadline: z.string().nullable().optional(),
  targetAudience: z.string().nullable().optional(),
  objective: z.string().nullable().optional(),
  script: z.string().nullable().optional(),
  storyboard: z.string().nullable().optional(),
  visualReferences: z.string().nullable().optional(),
  cta: z.string().nullable().optional(),
  videoDurationSec: z.number().int().positive().nullable().optional(),
})

const stageTransitionSchema = z.object({
  stage: z.enum(WORKFLOW_STAGES),
  note: z.string().optional(),
})

// GET /api/v1/orgs/:orgId/content
contentRoute.get('/', async (c) => {
  const organizationId = c.get('organizationId')
  const projectId = c.req.query('projectId')

  const conditions = [eq(contentItems.organizationId, organizationId)]
  if (projectId) {
    conditions.push(eq(contentItems.projectId, projectId))
  }

  const rows = await db
    .select({
      id: contentItems.id,
      projectId: contentItems.projectId,
      projectName: projects.name,
      title: contentItems.title,
      productName: contentItems.productName,
      platform: contentItems.platform,
      contentType: contentItems.contentType,
      stage: contentItems.stage,
      deadline: contentItems.deadline,
      scheduledAt: contentItems.scheduledAt,
      publicationStatus: contentItems.publicationStatus,
      briefId: contentBriefs.id,
      targetAudience: contentBriefs.targetAudience,
      objective: contentBriefs.objective,
      script: contentBriefs.script,
      storyboard: contentBriefs.storyboard,
      visualReferences: contentBriefs.visualReferences,
      cta: contentBriefs.cta,
      videoDurationSec: contentBriefs.videoDurationSec,
      createdAt: contentItems.createdAt,
    })
    .from(contentItems)
    .leftJoin(projects, eq(contentItems.projectId, projects.id))
    .leftJoin(contentBriefs, eq(contentBriefs.contentItemId, contentItems.id))
    .where(and(...conditions))
    .orderBy(desc(contentItems.createdAt))

  return ok(c, rows)
})

// POST /api/v1/orgs/:orgId/content
contentRoute.post('/', requirePermission('content:create'), async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const body = await c.req.json()
  const parsed = createContentSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data konten tidak valid.', 400, parsed.error.flatten())
  }

  // Verifikasi project milik organisasi yang sama
  const [proj] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, parsed.data.projectId), eq(projects.organizationId, organizationId)))
    .limit(1)

  if (!proj) {
    return fail(c, 'NOT_FOUND', 'Proyek tidak ditemukan di organisasi ini.', 404)
  }

  const [item] = await db
    .insert(contentItems)
    .values({
      organizationId,
      projectId: parsed.data.projectId,
      title: parsed.data.title,
      productName: parsed.data.productName ?? null,
      platform: parsed.data.platform,
      contentType: parsed.data.contentType,
      stage: 'BRIEF',
      deadline: parsed.data.deadline ? new Date(parsed.data.deadline) : null,
      createdBy: currentUser.id,
    })
    .returning()

  if (!item) {
    return fail(c, 'INTERNAL_ERROR', 'Gagal membuat konten.', 500)
  }

  await db.insert(contentBriefs).values({
    organizationId,
    contentItemId: item.id,
    targetAudience: parsed.data.targetAudience ?? null,
    objective: parsed.data.objective ?? null,
    script: parsed.data.script ?? null,
    storyboard: parsed.data.storyboard ?? null,
    visualReferences: parsed.data.visualReferences ?? null,
    cta: parsed.data.cta ?? null,
    videoDurationSec: parsed.data.videoDurationSec ?? null,
  })

  await db.insert(statusHistories).values({
    organizationId,
    contentItemId: item.id,
    fromStage: null,
    toStage: 'BRIEF',
    changedBy: currentUser.id,
    note: 'Konten dibuat pada tahap BRIEF',
  })

  return ok(c, item, 201)
})

const bulkContentSchema = z.object({
  projectId: z.string().uuid(),
  items: z.array(
    createContentSchema.omit({ projectId: true }).extend({
      scheduledAt: z.string().nullable().optional(),
    })
  ).min(1).max(100),
})

// POST /api/v1/orgs/:orgId/content/bulk — Import massal dari Content Planner / Excel
contentRoute.post('/bulk', requirePermission('content:create'), async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const body = await c.req.json()
  const parsed = bulkContentSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data import Excel tidak valid.', 400, parsed.error.flatten())
  }

  const [proj] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, parsed.data.projectId), eq(projects.organizationId, organizationId)))
    .limit(1)

  if (!proj) {
    return fail(c, 'NOT_FOUND', 'Proyek tidak ditemukan di organisasi ini.', 404)
  }

  const createdItems = []
  for (const row of parsed.data.items) {
    const [item] = await db
      .insert(contentItems)
      .values({
        organizationId,
        projectId: parsed.data.projectId,
        title: row.title,
        productName: row.productName ?? null,
        platform: row.platform,
        contentType: row.contentType,
        stage: 'BRIEF',
        deadline: row.deadline ? new Date(row.deadline) : null,
        scheduledAt: row.scheduledAt ? new Date(row.scheduledAt) : null,
        publicationStatus: row.scheduledAt ? 'scheduled' : 'unscheduled',
        createdBy: currentUser.id,
      })
      .returning()

    if (item) {
      await db.insert(contentBriefs).values({
        organizationId,
        contentItemId: item.id,
        targetAudience: row.targetAudience ?? null,
        objective: row.objective ?? null,
        script: row.script ?? null,
        storyboard: row.storyboard ?? null,
        visualReferences: row.visualReferences ?? null,
        cta: row.cta ?? null,
        videoDurationSec: row.videoDurationSec ?? null,
      })

      await db.insert(statusHistories).values({
        organizationId,
        contentItemId: item.id,
        fromStage: null,
        toStage: 'BRIEF',
        changedBy: currentUser.id,
        note: 'Diimpor dari Content Planner (Excel)',
      })

      createdItems.push(item)
    }
  }

  return ok(c, { importedCount: createdItems.length, items: createdItems }, 201)
})

// PATCH /api/v1/orgs/:orgId/content/:id/stage
contentRoute.patch('/:id/stage', requirePermission('workflow:advance'), async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const id = c.req.param('id')
  const body = await c.req.json()
  const parsed = stageTransitionSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Tahap workflow tidak valid.', 400)
  }

  const [existing] = await db
    .select()
    .from(contentItems)
    .where(and(eq(contentItems.id, id), eq(contentItems.organizationId, organizationId)))
    .limit(1)

  if (!existing) {
    return fail(c, 'NOT_FOUND', 'Konten tidak ditemukan.', 404)
  }

  const currentStage = existing.stage as WorkflowStage
  const targetStage = parsed.data.stage

  if (!canTransitionStage(currentStage, targetStage)) {
    return fail(
      c,
      'INVALID_TRANSITION',
      `Perpindahan status dari '${currentStage}' ke '${targetStage}' tidak diizinkan.`,
      422
    )
  }

  const [updated] = await db
    .update(contentItems)
    .set({
      stage: targetStage,
      updatedAt: new Date(),
      ...(targetStage === 'PUBLISHED' ? { publishedAt: new Date(), publicationStatus: 'published' } : {}),
    })
    .where(and(eq(contentItems.id, id), eq(contentItems.organizationId, organizationId)))
    .returning()

  await Promise.all([
    db.insert(statusHistories).values({
      organizationId,
      contentItemId: id,
      fromStage: currentStage,
      toStage: targetStage,
      changedBy: currentUser.id,
      note: parsed.data.note ?? null,
    }),
    db.insert(auditLogs).values({
      organizationId,
      actorId: currentUser.id,
      action: 'content.stage_changed',
      entityType: 'content_item',
      entityId: id,
      metadata: JSON.stringify({ from: currentStage, to: targetStage }),
    }),
  ])

  return ok(c, updated)
})

// GET /api/v1/orgs/:orgId/content/:id/history
contentRoute.get('/:id/history', async (c) => {
  const organizationId = c.get('organizationId')
  const id = c.req.param('id')

  const rows = await db
    .select()
    .from(statusHistories)
    .where(
      and(eq(statusHistories.contentItemId, id), eq(statusHistories.organizationId, organizationId))
    )
    .orderBy(desc(statusHistories.createdAt))

  return ok(c, rows)
})

const customStageSchema = z.object({
  name: z.string().min(2).max(60),
  slug: z
    .string()
    .min(2)
    .max(40)
    .regex(/^[A-Z0-9_]+$/),
  position: z.number().int().nonnegative().default(0),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default('#2563EB'),
  isTerminal: z.boolean().default(false),
})

// GET /api/v1/orgs/:orgId/content/workflow-stages
contentRoute.get('/workflow-stages', async (c) => {
  const organizationId = c.get('organizationId')
  const rows = await db
    .select()
    .from(workflowStages)
    .where(eq(workflowStages.organizationId, organizationId))
    .orderBy(workflowStages.position)
  return ok(c, rows)
})

// POST /api/v1/orgs/:orgId/content/workflow-stages
contentRoute.post('/workflow-stages', requirePermission('workflow:manage'), async (c) => {
  const organizationId = c.get('organizationId')
  const body = await c.req.json()
  const parsed = customStageSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data workflow stage tidak valid.', 400)
  }

  const [created] = await db
    .insert(workflowStages)
    .values({
      organizationId,
      name: parsed.data.name,
      slug: parsed.data.slug,
      position: parsed.data.position,
      color: parsed.data.color,
      isTerminal: parsed.data.isTerminal,
    })
    .returning()

  return ok(c, created, 201)
})

// DELETE /api/v1/orgs/:orgId/content/workflow-stages/:stageId
contentRoute.delete('/workflow-stages/:stageId', requirePermission('workflow:manage'), async (c) => {
  const organizationId = c.get('organizationId')
  const stageId = c.req.param('stageId')

  const [deleted] = await db
    .delete(workflowStages)
    .where(and(eq(workflowStages.id, stageId), eq(workflowStages.organizationId, organizationId)))
    .returning()

  if (!deleted) {
    return fail(c, 'NOT_FOUND', 'Workflow stage tidak ditemukan.', 404)
  }

  return ok(c, { deletedId: deleted.id })
})

const updateContentSchema = createContentSchema.partial().omit({ projectId: true })

// PATCH /api/v1/orgs/:orgId/content/:id
contentRoute.patch('/:id', requirePermission('content:edit'), async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const id = c.req.param('id')
  const body = await c.req.json()
  const parsed = updateContentSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data pembaruan konten tidak valid.', 400, parsed.error.flatten())
  }

  const d = parsed.data
  const itemUpdate: Record<string, unknown> = { updatedAt: new Date() }
  if (d.title !== undefined) itemUpdate.title = d.title.trim()
  if (d.productName !== undefined) itemUpdate.productName = d.productName
  if (d.platform !== undefined) itemUpdate.platform = d.platform
  if (d.contentType !== undefined) itemUpdate.contentType = d.contentType
  if (d.deadline !== undefined) itemUpdate.deadline = d.deadline ? new Date(d.deadline) : null

  const [updated] = await db
    .update(contentItems)
    .set(itemUpdate)
    .where(and(eq(contentItems.id, id), eq(contentItems.organizationId, organizationId)))
    .returning()

  if (!updated) {
    return fail(c, 'NOT_FOUND', 'Konten tidak ditemukan.', 404)
  }

  const briefUpdate: Record<string, unknown> = { updatedAt: new Date() }
  if (d.targetAudience !== undefined) briefUpdate.targetAudience = d.targetAudience
  if (d.objective !== undefined) briefUpdate.objective = d.objective
  if (d.script !== undefined) briefUpdate.script = d.script
  if (d.storyboard !== undefined) briefUpdate.storyboard = d.storyboard
  if (d.visualReferences !== undefined) briefUpdate.visualReferences = d.visualReferences
  if (d.cta !== undefined) briefUpdate.cta = d.cta
  if (d.videoDurationSec !== undefined) briefUpdate.videoDurationSec = d.videoDurationSec

  if (Object.keys(briefUpdate).length > 1) {
    await db
      .update(contentBriefs)
      .set(briefUpdate)
      .where(
        and(eq(contentBriefs.contentItemId, id), eq(contentBriefs.organizationId, organizationId))
      )
  }

  await db.insert(auditLogs).values({
    organizationId,
    actorId: currentUser.id,
    action: 'content.updated',
    entityType: 'content_item',
    entityId: id,
    metadata: JSON.stringify({ title: updated.title }),
  })

  return ok(c, updated)
})

// DELETE /api/v1/orgs/:orgId/content/:id
contentRoute.delete('/:id', requirePermission('content:edit'), async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const id = c.req.param('id')

  const [deleted] = await db
    .delete(contentItems)
    .where(and(eq(contentItems.id, id), eq(contentItems.organizationId, organizationId)))
    .returning()

  if (!deleted) {
    return fail(c, 'NOT_FOUND', 'Konten tidak ditemukan.', 404)
  }

  await db.insert(auditLogs).values({
    organizationId,
    actorId: currentUser.id,
    action: 'content.deleted',
    entityType: 'content_item',
    entityId: id,
    metadata: JSON.stringify({ title: deleted.title }),
  })

  return ok(c, { deletedId: deleted.id })
})

export default contentRoute
