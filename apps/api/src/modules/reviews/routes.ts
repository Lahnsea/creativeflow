import { Hono } from 'hono'
import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@creativeflow/database'
import {
  auditLogs,
  contentItems,
  mediaVersions,
  reviewComments,
  reviews,
  statusHistories,
  user,
} from '@creativeflow/database/schema'
import { fail, ok } from '../../lib/response'
import {
  requireAuth,
  requireOrgMember,
  requirePermission,
  type AuthVariables,
} from '../../middleware/tenant'

const reviewsRoute = new Hono<{ Variables: AuthVariables }>()

reviewsRoute.use('/*', requireAuth, requireOrgMember)

const createReviewSchema = z.object({
  contentItemId: z.string().uuid(),
  mediaVersionId: z.string().uuid(),
  summary: z.string().optional(),
})

const decisionSchema = z.object({
  decision: z.enum(['approved', 'revision_requested']),
  summary: z.string().optional(),
})

const commentSchema = z.object({
  comment: z.string().min(1),
  timestampSec: z.number().int().nonnegative().nullable().optional(),
})

// GET /api/v1/orgs/:orgId/reviews
reviewsRoute.get('/', async (c) => {
  const organizationId = c.get('organizationId')

  const reviewRows = await db
    .select({
      id: reviews.id,
      contentItemId: reviews.contentItemId,
      contentTitle: contentItems.title,
      mediaVersionId: reviews.mediaVersionId,
      versionNumber: mediaVersions.versionNumber,
      fileName: mediaVersions.fileName,
      externalUrl: mediaVersions.externalUrl,
      decision: reviews.decision,
      summary: reviews.summary,
      decidedAt: reviews.decidedAt,
      createdAt: reviews.createdAt,
    })
    .from(reviews)
    .leftJoin(contentItems, eq(reviews.contentItemId, contentItems.id))
    .leftJoin(mediaVersions, eq(reviews.mediaVersionId, mediaVersions.id))
    .where(eq(reviews.organizationId, organizationId))
    .orderBy(desc(reviews.createdAt))

  const commentRows = await db
    .select({
      id: reviewComments.id,
      reviewId: reviewComments.reviewId,
      comment: reviewComments.comment,
      timestampSec: reviewComments.timestampSec,
      authorName: user.name,
      createdAt: reviewComments.createdAt,
    })
    .from(reviewComments)
    .leftJoin(user, eq(reviewComments.authorId, user.id))
    .where(eq(reviewComments.organizationId, organizationId))
    .orderBy(reviewComments.createdAt)

  const result = reviewRows.map((r) => ({
    ...r,
    comments: commentRows.filter((cm) => cm.reviewId === r.id),
  }))

  return ok(c, result)
})

// POST /api/v1/orgs/:orgId/reviews — Ajukan review pada versi media tertentu
reviewsRoute.post('/', requirePermission('review:submit'), async (c) => {
  const organizationId = c.get('organizationId')
  const body = await c.req.json()
  const parsed = createReviewSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data review tidak valid.', 400)
  }

  const [version] = await db
    .select()
    .from(mediaVersions)
    .where(
      and(
        eq(mediaVersions.id, parsed.data.mediaVersionId),
        eq(mediaVersions.organizationId, organizationId)
      )
    )
    .limit(1)

  if (!version) {
    return fail(c, 'NOT_FOUND', 'Versi media tidak ditemukan.', 404)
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
    return fail(c, 'NOT_FOUND', 'Konten tidak ditemukan di organisasi ini.', 404)
  }

  const [created] = await db
    .insert(reviews)
    .values({
      organizationId,
      contentItemId: parsed.data.contentItemId,
      mediaVersionId: parsed.data.mediaVersionId,
      summary: parsed.data.summary ?? null,
      decision: 'pending',
    })
    .returning()

  return ok(c, created, 201)
})

// POST /api/v1/orgs/:orgId/reviews/:id/decision — Approve atau Request Revision
reviewsRoute.post('/:id/decision', requirePermission('review:decide'), async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const id = c.req.param('id')
  const body = await c.req.json()
  const parsed = decisionSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Keputusan review tidak valid.', 400)
  }

  const [updated] = await db
    .update(reviews)
    .set({
      decision: parsed.data.decision,
      summary: parsed.data.summary ?? null,
      reviewerId: currentUser.id,
      decidedAt: new Date(),
    })
    .where(and(eq(reviews.id, id), eq(reviews.organizationId, organizationId)))
    .returning()

  if (!updated) {
    return fail(c, 'NOT_FOUND', 'Review tidak ditemukan.', 404)
  }

  const nextStage = parsed.data.decision === 'approved' ? 'APPROVED' : 'REVISION'

  await Promise.all([
    db
      .update(contentItems)
      .set({ stage: nextStage, updatedAt: new Date() })
      .where(
        and(
          eq(contentItems.id, updated.contentItemId),
          eq(contentItems.organizationId, organizationId)
        )
      ),
    db.insert(statusHistories).values({
      organizationId,
      contentItemId: updated.contentItemId,
      fromStage: 'IN_REVIEW',
      toStage: nextStage,
      changedBy: currentUser.id,
      note: parsed.data.summary ?? `Keputusan review: ${parsed.data.decision}`,
    }),
    db.insert(auditLogs).values({
      organizationId,
      actorId: currentUser.id,
      action: `review.${parsed.data.decision}`,
      entityType: 'review',
      entityId: updated.id,
      metadata: JSON.stringify({ mediaVersionId: updated.mediaVersionId }),
    }),
  ])

  return ok(c, updated)
})

// POST /api/v1/orgs/:orgId/reviews/:id/comments
reviewsRoute.post('/:id/comments', async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const reviewId = c.req.param('id')
  const body = await c.req.json()
  const parsed = commentSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Komentar tidak valid.', 400)
  }

  const [reviewRow] = await db
    .select({ id: reviews.id })
    .from(reviews)
    .where(and(eq(reviews.id, reviewId), eq(reviews.organizationId, organizationId)))
    .limit(1)

  if (!reviewRow) {
    return fail(c, 'NOT_FOUND', 'Review tidak ditemukan di organisasi ini.', 404)
  }

  const [created] = await db
    .insert(reviewComments)
    .values({
      organizationId,
      reviewId,
      authorId: currentUser.id,
      comment: parsed.data.comment,
      timestampSec: parsed.data.timestampSec ?? null,
    })
    .returning()

  return ok(c, created, 201)
})

export default reviewsRoute
