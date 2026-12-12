import { Hono } from 'hono'
import { and, count, desc, eq, ilike } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@creativeflow/database'
import { auditLogs, projectMembers, projects, user } from '@creativeflow/database/schema'
import { fail, ok } from '../../lib/response'
import {
  requireAuth,
  requireOrgMember,
  requirePermission,
  type AuthVariables,
} from '../../middleware/tenant'

const projectsRoute = new Hono<{ Variables: AuthVariables }>()

projectsRoute.use('/*', requireAuth, requireOrgMember)

const createProjectSchema = z.object({
  name: z.string().min(2).max(120),
  workspaceId: z.string().uuid().nullable().optional(),
  description: z.string().nullable().optional(),
  deadline: z.string().nullable().optional(),
})

const updateProjectSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().nullable().optional(),
  status: z.enum(['active', 'archived', 'completed']).optional(),
  deadline: z.string().nullable().optional(),
})

const addMemberSchema = z.object({
  userId: z.string().min(1),
  role: z.string().default('creator'),
})

// GET /api/v1/orgs/:orgId/projects?search=&status=&page=1&limit=20
projectsRoute.get('/', async (c) => {
  const organizationId = c.get('organizationId')
  const search = c.req.query('search')?.trim() ?? ''
  const status = c.req.query('status')?.trim() ?? ''
  const page = Math.max(1, Number(c.req.query('page') ?? 1))
  const limit = Math.min(50, Math.max(1, Number(c.req.query('limit') ?? 20)))
  const offset = (page - 1) * limit

  const conditions = [eq(projects.organizationId, organizationId)]
  if (status && status !== 'all') {
    conditions.push(eq(projects.status, status))
  }
  if (search) {
    conditions.push(ilike(projects.name, `%${search}%`))
  }

  const whereClause = and(...conditions)

  const [items, [totalRow]] = await Promise.all([
    db
      .select()
      .from(projects)
      .where(whereClause)
      .orderBy(desc(projects.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ value: count() }).from(projects).where(whereClause),
  ])

  return ok(c, {
    items,
    pagination: {
      page,
      limit,
      total: Number(totalRow?.value ?? 0),
    },
  })
})

// POST /api/v1/orgs/:orgId/projects
projectsRoute.post('/', requirePermission('project:create'), async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const body = await c.req.json()
  const parsed = createProjectSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data proyek tidak valid.', 400, parsed.error.flatten())
  }

  const [created] = await db
    .insert(projects)
    .values({
      organizationId,
      workspaceId: parsed.data.workspaceId ?? null,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      deadline: parsed.data.deadline ? new Date(parsed.data.deadline) : null,
      createdBy: currentUser.id,
    })
    .returning()

  if (!created) {
    return fail(c, 'INTERNAL_ERROR', 'Gagal membuat proyek.', 500)
  }

  await db.insert(auditLogs).values({
    organizationId,
    actorId: currentUser.id,
    action: 'project.created',
    entityType: 'project',
    entityId: created.id,
    metadata: JSON.stringify({ name: created.name }),
  })

  return ok(c, created, 201)
})

// PATCH /api/v1/orgs/:orgId/projects/:id
projectsRoute.patch('/:id', requirePermission('project:edit'), async (c) => {
  const organizationId = c.get('organizationId')
  const id = c.req.param('id')
  const body = await c.req.json()
  const parsed = updateProjectSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data pembaruan proyek tidak valid.', 400)
  }

  const updateValues: Record<string, unknown> = {
    updatedAt: new Date(),
  }
  if (parsed.data.name !== undefined) updateValues.name = parsed.data.name
  if (parsed.data.description !== undefined) updateValues.description = parsed.data.description
  if (parsed.data.status !== undefined) updateValues.status = parsed.data.status
  if (parsed.data.deadline !== undefined) {
    updateValues.deadline = parsed.data.deadline ? new Date(parsed.data.deadline) : null
  }

  const [updated] = await db
    .update(projects)
    .set(updateValues)
    .where(and(eq(projects.id, id), eq(projects.organizationId, organizationId)))
    .returning()

  if (!updated) {
    return fail(c, 'NOT_FOUND', 'Proyek tidak ditemukan.', 404)
  }

  return ok(c, updated)
})

// GET /api/v1/orgs/:orgId/projects/:id/members
projectsRoute.get('/:id/members', async (c) => {
  const organizationId = c.get('organizationId')
  const projectId = c.req.param('id')

  const rows = await db
    .select({
      id: projectMembers.id,
      userId: projectMembers.userId,
      role: projectMembers.role,
      name: user.name,
      email: user.email,
    })
    .from(projectMembers)
    .innerJoin(user, eq(projectMembers.userId, user.id))
    .where(
      and(eq(projectMembers.projectId, projectId), eq(projectMembers.organizationId, organizationId))
    )

  return ok(c, rows)
})

// POST /api/v1/orgs/:orgId/projects/:id/members
projectsRoute.post('/:id/members', requirePermission('project:edit'), async (c) => {
  const organizationId = c.get('organizationId')
  const projectId = c.req.param('id')
  const body = await c.req.json()
  const parsed = addMemberSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data anggota proyek tidak valid.', 400)
  }

  const [created] = await db
    .insert(projectMembers)
    .values({
      organizationId,
      projectId,
      userId: parsed.data.userId,
      role: parsed.data.role,
    })
    .returning()

  return ok(c, created, 201)
})

export default projectsRoute
