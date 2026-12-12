import { Hono } from 'hono'
import { and, desc, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@creativeflow/database'
import {
  auditLogs,
  contentItems,
  member,
  taskAssignees,
  taskDependencies,
  tasks,
  user,
} from '@creativeflow/database/schema'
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

  const allRows = await db
    .select({
      id: tasks.id,
      contentItemId: tasks.contentItemId,
      contentTitle: contentItems.title,
      parentTaskId: tasks.parentTaskId,
      isSubtask: tasks.isSubtask,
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

  const taskRows = allRows.filter((t) => !t.isSubtask)
  const subtaskRows = allRows.filter((t) => t.isSubtask)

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
    subtasks: subtaskRows.filter((s) => s.parentTaskId === t.id),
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
    const validMembers = await db
      .select({ userId: member.userId })
      .from(member)
      .where(
        and(
          eq(member.organizationId, organizationId),
          inArray(member.userId, parsed.data.assigneeIds)
        )
      )

    if (validMembers.length !== new Set(parsed.data.assigneeIds).size) {
      return fail(
        c,
        'CROSS_TENANT_FORBIDDEN',
        'Semua assignee harus merupakan anggota organisasi ini.',
        403
      )
    }

    await db.insert(taskAssignees).values(
      parsed.data.assigneeIds.map((userId) => ({
        organizationId,
        taskId: created.id,
        userId,
      }))
    )
  }

  await db.insert(auditLogs).values({
    organizationId,
    actorId: currentUser.id,
    action: 'task.created',
    entityType: 'task',
    entityId: created.id,
    metadata: JSON.stringify({ title: created.title }),
  })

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

  await db.insert(auditLogs).values({
    organizationId,
    actorId: c.get('user').id,
    action: 'task.updated',
    entityType: 'task',
    entityId: id,
    metadata: JSON.stringify(parsed.data),
  })

  return ok(c, updated)
})

const dependencySchema = z.object({
  dependsOnTaskId: z.string().uuid(),
})

// GET /api/v1/orgs/:orgId/tasks/:id/dependencies
tasksRoute.get('/:id/dependencies', async (c) => {
  const organizationId = c.get('organizationId')
  const taskId = c.req.param('id')

  const rows = await db
    .select({
      id: taskDependencies.id,
      dependsOnTaskId: taskDependencies.dependsOnTaskId,
      title: tasks.title,
      status: tasks.status,
    })
    .from(taskDependencies)
    .innerJoin(tasks, eq(taskDependencies.dependsOnTaskId, tasks.id))
    .where(
      and(eq(taskDependencies.taskId, taskId), eq(taskDependencies.organizationId, organizationId))
    )

  return ok(c, rows)
})

// POST /api/v1/orgs/:orgId/tasks/:id/dependencies
tasksRoute.post('/:id/dependencies', requirePermission('task:update'), async (c) => {
  const organizationId = c.get('organizationId')
  const taskId = c.req.param('id')
  const body = await c.req.json()
  const parsed = dependencySchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'ID dependency tidak valid.', 400)
  }

  if (taskId === parsed.data.dependsOnTaskId) {
    return fail(c, 'INVALID_DEPENDENCY', 'Task tidak dapat bergantung pada dirinya sendiri.', 400)
  }

  const orgTasks = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(
      and(
        eq(tasks.organizationId, organizationId),
        inArray(tasks.id, [taskId, parsed.data.dependsOnTaskId])
      )
    )

  if (orgTasks.length !== 2) {
    return fail(c, 'NOT_FOUND', 'Task tidak ditemukan di organisasi ini.', 404)
  }

  const [created] = await db
    .insert(taskDependencies)
    .values({
      organizationId,
      taskId,
      dependsOnTaskId: parsed.data.dependsOnTaskId,
    })
    .returning()

  return ok(c, created, 201)
})

// DELETE /api/v1/orgs/:orgId/tasks/:id/dependencies/:depId
tasksRoute.delete('/:id/dependencies/:depId', requirePermission('task:update'), async (c) => {
  const organizationId = c.get('organizationId')
  const taskId = c.req.param('id')
  const depId = c.req.param('depId')

  const [deleted] = await db
    .delete(taskDependencies)
    .where(
      and(
        eq(taskDependencies.id, depId),
        eq(taskDependencies.taskId, taskId),
        eq(taskDependencies.organizationId, organizationId)
      )
    )
    .returning()

  if (!deleted) {
    return fail(c, 'NOT_FOUND', 'Dependency tidak ditemukan.', 404)
  }

  return ok(c, { deletedId: deleted.id })
})

const subtaskSchema = z.object({
  title: z.string().min(2).max(150),
})

// POST /api/v1/orgs/:orgId/tasks/:id/subtasks
tasksRoute.post('/:id/subtasks', requirePermission('task:create'), async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const parentId = c.req.param('id')
  const body = await c.req.json()
  const parsed = subtaskSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Judul subtask tidak valid.', 400)
  }

  const [parent] = await db
    .select({ id: tasks.id, contentItemId: tasks.contentItemId })
    .from(tasks)
    .where(and(eq(tasks.id, parentId), eq(tasks.organizationId, organizationId)))
    .limit(1)

  if (!parent) {
    return fail(c, 'NOT_FOUND', 'Task induk tidak ditemukan.', 404)
  }

  const [created] = await db
    .insert(tasks)
    .values({
      organizationId,
      contentItemId: parent.contentItemId,
      parentTaskId: parent.id,
      isSubtask: true,
      title: parsed.data.title.trim(),
      priority: 'medium',
      status: 'todo',
      createdBy: currentUser.id,
    })
    .returning()

  return ok(c, created, 201)
})

// DELETE /api/v1/orgs/:orgId/tasks/:id
tasksRoute.delete('/:id', requirePermission('task:create'), async (c) => {
  const organizationId = c.get('organizationId')
  const id = c.req.param('id')

  const [deleted] = await db
    .delete(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.organizationId, organizationId)))
    .returning()

  if (!deleted) {
    return fail(c, 'NOT_FOUND', 'Task tidak ditemukan.', 404)
  }

  await db
    .delete(tasks)
    .where(and(eq(tasks.parentTaskId, id), eq(tasks.organizationId, organizationId)))

  await db.insert(auditLogs).values({
    organizationId,
    actorId: c.get('user').id,
    action: 'task.deleted',
    entityType: 'task',
    entityId: id,
    metadata: JSON.stringify({ title: deleted.title }),
  })

  return ok(c, { deletedId: deleted.id })
})

export default tasksRoute
