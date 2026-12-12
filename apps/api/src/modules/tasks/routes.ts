import { Hono } from 'hono'
import { and, desc, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@creativeflow/database'
import { contentItems, taskAssignees, tasks, user } from '@creativeflow/database/schema'
import { fail, ok } from '../../lib/response'
import {
  requireAuth,
  requireOrgMember,
  requirePermission,
  type AuthVariables,
} from '../../middleware/tenant'

const tasksRoute = new Hono<{ Variables: AuthVariables }>()

tasksRoute.use('/*', requireAuth, requireOrgMember)

const createTaskSchema = z.object({
  contentItemId: z.string().uuid(),
  title: z.string().min(2).max(150),
  description: z.string().nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  deadline: z.string().nullable().optional(),
  assigneeIds: z.array(z.string()).default([]),
})

const updateTaskSchema = z.object({
  status: z.enum(['todo', 'in_progress', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  title: z.string().min(2).max(150).optional(),
  description: z.string().nullable().optional(),
})

// GET /api/v1/orgs/:orgId/tasks
tasksRoute.get('/', async (c) => {
  const organizationId = c.get('organizationId')

  const taskRows = await db
    .select({
      id: tasks.id,
      contentItemId: tasks.contentItemId,
      contentTitle: contentItems.title,
      title: tasks.title,
      description: tasks.description,
      priority: tasks.priority,
      status: tasks.status,
      deadline: tasks.deadline,
      createdAt: tasks.createdAt,
    })
    .from(tasks)
    .leftJoin(contentItems, eq(tasks.contentItemId, contentItems.id))
    .where(eq(tasks.organizationId, organizationId))
    .orderBy(desc(tasks.createdAt))

  const taskIds = taskRows.map((t) => t.id)
  const assigneeRows =
    taskIds.length > 0
      ? await db
          .select({
            taskId: taskAssignees.taskId,
            userId: taskAssignees.userId,
            name: user.name,
          })
          .from(taskAssignees)
          .innerJoin(user, eq(taskAssignees.userId, user.id))
          .where(
            and(
              eq(taskAssignees.organizationId, organizationId),
              inArray(taskAssignees.taskId, taskIds)
            )
          )
      : []

  const result = taskRows.map((t) => ({
    ...t,
    assignees: assigneeRows.filter((a) => a.taskId === t.id),
  }))

  return ok(c, result)
})

// POST /api/v1/orgs/:orgId/tasks
tasksRoute.post('/', requirePermission('task:create'), async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const body = await c.req.json()
  const parsed = createTaskSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data task tidak valid.', 400, parsed.error.flatten())
  }

  const [content] = await db
    .select({ id: contentItems.id })
    .from(contentItems)
    .where(
      and(
        eq(contentItems.id, parsed.data.contentItemId),
        eq(contentItems.organizationId, organizationId)
      )
    )
    .limit(1)

  if (!content) {
    return fail(c, 'NOT_FOUND', 'Konten tidak ditemukan.', 404)
  }

  const [created] = await db
    .insert(tasks)
    .values({
      organizationId,
      contentItemId: parsed.data.contentItemId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      priority: parsed.data.priority,
      deadline: parsed.data.deadline ? new Date(parsed.data.deadline) : null,
      createdBy: currentUser.id,
    })
    .returning()

  if (!created) {
    return fail(c, 'INTERNAL_ERROR', 'Gagal membuat tugas.', 500)
  }

  if (parsed.data.assigneeIds.length > 0) {
    await db.insert(taskAssignees).values(
      parsed.data.assigneeIds.map((userId) => ({
        organizationId,
        taskId: created.id,
        userId,
      }))
    )
  }

  return ok(c, created, 201)
})

// PATCH /api/v1/orgs/:orgId/tasks/:id
tasksRoute.patch('/:id', requirePermission('task:update'), async (c) => {
  const organizationId = c.get('organizationId')
  const id = c.req.param('id')
  const body = await c.req.json()
  const parsed = updateTaskSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data pembaruan task tidak valid.', 400)
  }

  const [updated] = await db
    .update(tasks)
    .set({
      ...parsed.data,
      updatedAt: new Date(),
    })
    .where(and(eq(tasks.id, id), eq(tasks.organizationId, organizationId)))
    .returning()

  if (!updated) {
    return fail(c, 'NOT_FOUND', 'Task tidak ditemukan.', 404)
  }

  return ok(c, updated)
})

export default tasksRoute
