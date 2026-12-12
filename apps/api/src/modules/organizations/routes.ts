import { Hono } from 'hono'
import { and, desc, eq, gt, ilike } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@creativeflow/database'
import {
  auditLogs,
  invitation,
  joinRequests,
  member,
  organization,
  user,
  workspaces,
} from '@creativeflow/database/schema'
import { ROLES } from '@creativeflow/shared'
import { canAssignRole } from '../../lib/rbac'
import { fail, ok } from '../../lib/response'
import {
  requireAuth,
  requireOrgMember,
  requirePermission,
  type AuthVariables,
} from '../../middleware/tenant'

const orgsRoute = new Hono<{ Variables: AuthVariables }>()

orgsRoute.use('/*', requireAuth)

const createOrgSchema = z.object({
  name: z.string().min(2).max(80),
  slug: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/),
})

const createWorkspaceSchema = z.object({
  name: z.string().min(2).max(80),
  slug: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().optional(),
})

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(ROLES).default('creator'),
})

const updateRoleSchema = z.object({
  role: z.enum(ROLES),
})

// GET /api/v1/organizations — Daftar organisasi tempat user menjadi anggota
orgsRoute.get('/', async (c) => {
  const currentUser = c.get('user')
  const rows = await db
    .select({
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      logo: organization.logo,
      brandColor: organization.brandColor,
      role: member.role,
      createdAt: organization.createdAt,
    })
    .from(member)
    .innerJoin(organization, eq(member.organizationId, organization.id))
    .where(eq(member.userId, currentUser.id))

  return ok(c, rows)
})

// POST /api/v1/organizations — Buat organisasi baru + default workspace + owner membership
orgsRoute.post('/', async (c) => {
  const currentUser = c.get('user')
  const body = await c.req.json()
  const parsed = createOrgSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data organisasi tidak valid.', 400, parsed.error.flatten())
  }

  const [existing] = await db
    .select({ id: organization.id })
    .from(organization)
    .where(eq(organization.slug, parsed.data.slug))
    .limit(1)

  if (existing) {
    return fail(c, 'SLUG_TAKEN', 'Slug organisasi sudah digunakan.', 409)
  }

  const orgId = crypto.randomUUID()
  const [createdOrg] = await db
    .insert(organization)
    .values({
      id: orgId,
      name: parsed.data.name,
      slug: parsed.data.slug,
    })
    .returning()

  await db.insert(member).values({
    id: crypto.randomUUID(),
    organizationId: orgId,
    userId: currentUser.id,
    role: 'owner',
  })

  await db.insert(workspaces).values({
    organizationId: orgId,
    name: 'Main Workspace',
    slug: 'main',
    description: 'Workspace utama organisasi',
  })

  await db.insert(auditLogs).values({
    organizationId: orgId,
    actorId: currentUser.id,
    action: 'organization.created',
    entityType: 'organization',
    entityId: orgId,
    metadata: JSON.stringify({ name: parsed.data.name }),
  })

  return ok(c, { ...createdOrg, role: 'owner' }, 201)
})

// GET /api/v1/organizations/:orgId/workspaces
orgsRoute.get('/:orgId/workspaces', requireOrgMember, async (c) => {
  const organizationId = c.get('organizationId')
  const rows = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.organizationId, organizationId))
  return ok(c, rows)
})

// POST /api/v1/organizations/:orgId/workspaces
orgsRoute.post(
  '/:orgId/workspaces',
  requireOrgMember,
  requirePermission('workspace:manage'),
  async (c) => {
    const organizationId = c.get('organizationId')
    const body = await c.req.json()
    const parsed = createWorkspaceSchema.safeParse(body)
    if (!parsed.success) {
      return fail(c, 'VALIDATION_ERROR', 'Data workspace tidak valid.', 400, parsed.error.flatten())
    }

    const [created] = await db
      .insert(workspaces)
      .values({
        organizationId,
        name: parsed.data.name,
        slug: parsed.data.slug,
        description: parsed.data.description ?? null,
      })
      .returning()

    return ok(c, created, 201)
  }
)

// DELETE /api/v1/organizations/:orgId/workspaces/:workspaceId
orgsRoute.delete(
  '/:orgId/workspaces/:workspaceId',
  requireOrgMember,
  requirePermission('workspace:manage'),
  async (c) => {
    const organizationId = c.get('organizationId')
    const workspaceId = c.req.param('workspaceId')

    const allWs = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.organizationId, organizationId))

    if (allWs.length <= 1) {
      return fail(c, 'CANNOT_DELETE_LAST', 'Organisasi harus memiliki minimal satu workspace.', 400)
    }

    const [deleted] = await db
      .delete(workspaces)
      .where(and(eq(workspaces.id, workspaceId), eq(workspaces.organizationId, organizationId)))
      .returning()

    if (!deleted) {
      return fail(c, 'NOT_FOUND', 'Workspace tidak ditemukan.', 404)
    }

    return ok(c, { deletedId: deleted.id })
  }
)

// GET /api/v1/organizations/:orgId/members
orgsRoute.get('/:orgId/members', requireOrgMember, async (c) => {
  const organizationId = c.get('organizationId')
  const rows = await db
    .select({
      id: member.id,
      userId: member.userId,
      role: member.role,
      name: user.name,
      email: user.email,
      createdAt: member.createdAt,
    })
    .from(member)
    .innerJoin(user, eq(member.userId, user.id))
    .where(eq(member.organizationId, organizationId))

  return ok(c, rows)
})

// POST /api/v1/organizations/:orgId/invitations
orgsRoute.post(
  '/:orgId/invitations',
  requireOrgMember,
  requirePermission('member:manage'),
  async (c) => {
    const organizationId = c.get('organizationId')
    const currentUser = c.get('user')
    const actorRole = c.get('memberRole')
    const body = await c.req.json()
    const parsed = inviteSchema.safeParse(body)
    if (!parsed.success) {
      return fail(c, 'VALIDATION_ERROR', 'Data undangan tidak valid.', 400, parsed.error.flatten())
    }

    if (!canAssignRole(actorRole, parsed.data.role)) {
      return fail(
        c,
        'PRIVILEGE_ESCALATION',
        `Role '${actorRole}' tidak dapat mengundang dengan role '${parsed.data.role}'.`,
        403
      )
    }

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    const [created] = await db
      .insert(invitation)
      .values({
        id: crypto.randomUUID(),
        organizationId,
        email: parsed.data.email.toLowerCase(),
        role: parsed.data.role,
        status: 'pending',
        expiresAt,
        inviterId: currentUser.id,
      })
      .returning()

    return ok(c, created, 201)
  }
)

// DELETE /api/v1/organizations/:orgId/workspaces/:workspaceId
orgsRoute.delete(
  '/:orgId/workspaces/:workspaceId',
  requireOrgMember,
  requirePermission('workspace:manage'),
  async (c) => {
    const organizationId = c.get('organizationId')
    const workspaceId = c.req.param('workspaceId')

    const allWs = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.organizationId, organizationId))

    if (allWs.length <= 1) {
      return fail(c, 'CANNOT_DELETE_LAST', 'Organisasi harus memiliki minimal satu workspace.', 400)
    }

    const [deleted] = await db
      .delete(workspaces)
      .where(and(eq(workspaces.id, workspaceId), eq(workspaces.organizationId, organizationId)))
      .returning()

    if (!deleted) {
      return fail(c, 'NOT_FOUND', 'Workspace tidak ditemukan.', 404)
    }

    return ok(c, { deletedId: deleted.id })
  }
)

// GET /api/v1/organizations/invitations/pending — Daftar undangan masuk untuk user yang login
orgsRoute.get('/invitations/pending', async (c) => {
  const currentUser = c.get('user')
  const rows = await db
    .select({
      id: invitation.id,
      organizationId: invitation.organizationId,
      orgName: organization.name,
      orgSlug: organization.slug,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
      createdAt: invitation.createdAt,
    })
    .from(invitation)
    .innerJoin(organization, eq(invitation.organizationId, organization.id))
    .where(
      and(
        eq(invitation.email, currentUser.email.toLowerCase()),
        eq(invitation.status, 'pending'),
        gt(invitation.expiresAt, new Date())
      )
    )

  return ok(c, rows)
})

// POST /api/v1/organizations/invitations/:id/accept
orgsRoute.post('/invitations/:id/accept', async (c) => {
  const currentUser = c.get('user')
  const inviteId = c.req.param('id')

  const [inv] = await db
    .select()
    .from(invitation)
    .where(and(eq(invitation.id, inviteId), eq(invitation.status, 'pending')))
    .limit(1)

  if (!inv || inv.expiresAt < new Date()) {
    return fail(c, 'INVALID_INVITATION', 'Undangan tidak ditemukan atau sudah kedaluwarsa.', 404)
  }

  if (inv.email.toLowerCase() !== currentUser.email.toLowerCase()) {
    return fail(c, 'FORBIDDEN', 'Undangan ini ditujukan untuk email lain.', 403)
  }

  await db.insert(member).values({
    id: crypto.randomUUID(),
    organizationId: inv.organizationId,
    userId: currentUser.id,
    role: inv.role,
  })

  await db.update(invitation).set({ status: 'accepted' }).where(eq(invitation.id, inv.id))

  return ok(c, { organizationId: inv.organizationId, role: inv.role })
})

// PATCH /api/v1/organizations/:orgId/members/:memberId
orgsRoute.patch(
  '/:orgId/members/:memberId',
  requireOrgMember,
  requirePermission('member:manage'),
  async (c) => {
    const organizationId = c.get('organizationId')
    const actorRole = c.get('memberRole')
    const currentUser = c.get('user')
    const memberId = c.req.param('memberId')
    const body = await c.req.json()
    const parsed = updateRoleSchema.safeParse(body)
    if (!parsed.success) {
      return fail(c, 'VALIDATION_ERROR', 'Role tidak valid.', 400)
    }

    const [targetMember] = await db
      .select()
      .from(member)
      .where(and(eq(member.id, memberId), eq(member.organizationId, organizationId)))
      .limit(1)

    if (!targetMember) {
      return fail(c, 'NOT_FOUND', 'Anggota tidak ditemukan.', 404)
    }

    if (
      !canAssignRole(actorRole, parsed.data.role) ||
      (targetMember.role === 'owner' && actorRole !== 'owner')
    ) {
      return fail(
        c,
        'PRIVILEGE_ESCALATION',
        `Role '${actorRole}' tidak berwenang mengubah anggota menjadi '${parsed.data.role}'.`,
        403
      )
    }

    const [updated] = await db
      .update(member)
      .set({ role: parsed.data.role })
      .where(and(eq(member.id, memberId), eq(member.organizationId, organizationId)))
      .returning()

    await db.insert(auditLogs).values({
      organizationId,
      actorId: currentUser.id,
      action: 'member.role_updated',
      entityType: 'member',
      entityId: memberId,
      metadata: JSON.stringify({ from: targetMember.role, to: parsed.data.role }),
    })

    return ok(c, updated)
  }
)

const joinRequestSchema = z.object({
  requestedRole: z.enum(['manager', 'reviewer', 'creator', 'editor']).default('creator'),
  note: z.string().max(300).optional(),
})

const decideJoinSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  role: z.enum(ROLES).optional(),
})

// GET /api/v1/organizations/directory?search= — Cari perusahaan untuk diajukan bergabung
orgsRoute.get('/directory', async (c) => {
  const search = c.req.query('search')?.trim() ?? ''
  const rows = search
    ? await db
        .select({ id: organization.id, name: organization.name, slug: organization.slug })
        .from(organization)
        .where(ilike(organization.name, `%${search}%`))
        .limit(20)
    : await db
        .select({ id: organization.id, name: organization.name, slug: organization.slug })
        .from(organization)
        .limit(20)

  return ok(c, rows)
})

// GET /api/v1/organizations/join-requests/mine — Daftar pengajuan gabung milik user yang login
orgsRoute.get('/join-requests/mine', async (c) => {
  const currentUser = c.get('user')
  const rows = await db
    .select({
      id: joinRequests.id,
      organizationId: joinRequests.organizationId,
      orgName: organization.name,
      orgSlug: organization.slug,
      requestedRole: joinRequests.requestedRole,
      note: joinRequests.note,
      status: joinRequests.status,
      createdAt: joinRequests.createdAt,
    })
    .from(joinRequests)
    .innerJoin(organization, eq(joinRequests.organizationId, organization.id))
    .where(eq(joinRequests.userId, currentUser.id))
    .orderBy(desc(joinRequests.createdAt))

  return ok(c, rows)
})

// POST /api/v1/organizations/:orgId/join-requests — Karyawan mengajukan masuk ke perusahaan
orgsRoute.post('/:orgId/join-requests', async (c) => {
  const currentUser = c.get('user')
  const orgId = c.req.param('orgId')
  const body = await c.req.json().catch(() => ({}))
  const parsed = joinRequestSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data pengajuan tidak valid.', 400)
  }

  const [alreadyMember] = await db
    .select({ id: member.id })
    .from(member)
    .where(and(eq(member.organizationId, orgId), eq(member.userId, currentUser.id)))
    .limit(1)

  if (alreadyMember) {
    return fail(c, 'ALREADY_MEMBER', 'Anda sudah menjadi anggota perusahaan ini.', 409)
  }

  const [existingPending] = await db
    .select({ id: joinRequests.id })
    .from(joinRequests)
    .where(
      and(
        eq(joinRequests.organizationId, orgId),
        eq(joinRequests.userId, currentUser.id),
        eq(joinRequests.status, 'pending')
      )
    )
    .limit(1)

  if (existingPending) {
    return fail(c, 'ALREADY_REQUESTED', 'Pengajuan Anda masih menunggu persetujuan Owner.', 409)
  }

  const [created] = await db
    .insert(joinRequests)
    .values({
      id: crypto.randomUUID(),
      organizationId: orgId,
      userId: currentUser.id,
      requestedRole: parsed.data.requestedRole,
      note: parsed.data.note ?? null,
      status: 'pending',
    })
    .returning()

  return ok(c, created, 201)
})

// GET /api/v1/organizations/:orgId/join-requests — Owner/Admin cek pendaftaran karyawan masuk
orgsRoute.get(
  '/:orgId/join-requests',
  requireOrgMember,
  requirePermission('member:manage'),
  async (c) => {
    const organizationId = c.get('organizationId')
    const rows = await db
      .select({
        id: joinRequests.id,
        userId: joinRequests.userId,
        name: user.name,
        email: user.email,
        requestedRole: joinRequests.requestedRole,
        note: joinRequests.note,
        status: joinRequests.status,
        createdAt: joinRequests.createdAt,
      })
      .from(joinRequests)
      .innerJoin(user, eq(joinRequests.userId, user.id))
      .where(and(eq(joinRequests.organizationId, organizationId), eq(joinRequests.status, 'pending')))
      .orderBy(desc(joinRequests.createdAt))

    return ok(c, rows)
  }
)

// POST /api/v1/organizations/:orgId/join-requests/:requestId/decide — Owner/Admin setujui/tolak
orgsRoute.post(
  '/:orgId/join-requests/:requestId/decide',
  requireOrgMember,
  requirePermission('member:manage'),
  async (c) => {
    const organizationId = c.get('organizationId')
    const actorRole = c.get('memberRole')
    const currentUser = c.get('user')
    const requestId = c.req.param('requestId')
    const body = await c.req.json()
    const parsed = decideJoinSchema.safeParse(body)
    if (!parsed.success) {
      return fail(c, 'VALIDATION_ERROR', 'Keputusan tidak valid.', 400)
    }

    const [reqRow] = await db
      .select()
      .from(joinRequests)
      .where(
        and(
          eq(joinRequests.id, requestId),
          eq(joinRequests.organizationId, organizationId),
          eq(joinRequests.status, 'pending')
        )
      )
      .limit(1)

    if (!reqRow) {
      return fail(c, 'NOT_FOUND', 'Pengajuan tidak ditemukan atau sudah diproses.', 404)
    }

    if (parsed.data.decision === 'approved') {
      const assignedRole = parsed.data.role ?? reqRow.requestedRole
      if (!canAssignRole(actorRole, assignedRole)) {
        return fail(
          c,
          'PRIVILEGE_ESCALATION',
          `Role '${actorRole}' tidak dapat menyetujui dengan role '${assignedRole}'.`,
          403
        )
      }
      await db
        .update(joinRequests)
        .set({ status: parsed.data.decision, reviewedBy: currentUser.id })
        .where(eq(joinRequests.id, requestId))

      await db
        .insert(member)
        .values({
          id: crypto.randomUUID(),
          organizationId,
          userId: reqRow.userId,
          role: assignedRole,
        })
        .onConflictDoNothing()

      await db.insert(auditLogs).values({
        organizationId,
        actorId: currentUser.id,
        action: 'member.approved',
        entityType: 'join_request',
        entityId: requestId,
        metadata: JSON.stringify({ userId: reqRow.userId, role: assignedRole }),
      })
    } else {
      await db
        .update(joinRequests)
        .set({ status: parsed.data.decision, reviewedBy: currentUser.id })
        .where(eq(joinRequests.id, requestId))
    }

    return ok(c, { id: requestId, status: parsed.data.decision })
  }
)

const brandingSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  logo: z.string().max(1_500_000).nullable().optional(),
  brandColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
})

// PATCH /api/v1/organizations/:orgId — Update Organization Branding (Khusus Owner)
orgsRoute.patch('/:orgId', requireOrgMember, requirePermission('org:manage'), async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const body = await c.req.json()
  const parsed = brandingSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data branding tidak valid.', 400, parsed.error.flatten())
  }

  const [updated] = await db
    .update(organization)
    .set(parsed.data)
    .where(eq(organization.id, organizationId))
    .returning()

  await db.insert(auditLogs).values({
    organizationId,
    actorId: currentUser.id,
    action: 'organization.branding_updated',
    entityType: 'organization',
    entityId: organizationId,
    metadata: JSON.stringify(parsed.data),
  })

  return ok(c, updated)
})

// GET /api/v1/organizations/:orgId/audit-logs — Lihat histori audit log organisasi
orgsRoute.get(
  '/:orgId/audit-logs',
  requireOrgMember,
  requirePermission('audit:read'),
  async (c) => {
    const organizationId = c.get('organizationId')
    const rows = await db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        metadata: auditLogs.metadata,
        actorName: user.name,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(user, eq(auditLogs.actorId, user.id))
      .where(eq(auditLogs.organizationId, organizationId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(50)

    return ok(c, rows)
  }
)

export default orgsRoute
