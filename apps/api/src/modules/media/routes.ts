import { Hono } from 'hono'
import { and, desc, eq, max } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@creativeflow/database'
import { contentItems, mediaAssets, mediaVersions } from '@creativeflow/database/schema'
import { fail, ok } from '../../lib/response'
import {
  requireAuth,
  requireOrgMember,
  requirePermission,
  type AuthVariables,
} from '../../middleware/tenant'

const mediaRoute = new Hono<{ Variables: AuthVariables }>()

mediaRoute.use('/*', requireAuth, requireOrgMember)

const uploadUrlSchema = z.object({
  contentItemId: z.string().uuid(),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
})

const createVersionSchema = z.object({
  mediaAssetId: z.string().uuid().optional(),
  contentItemId: z.string().uuid(),
  title: z.string().min(2).max(150),
  mediaType: z.enum(['video', 'image']).default('video'),
  storageKey: z.string().min(1),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  fileSizeBytes: z.number().int().nonnegative().default(0),
  notes: z.string().nullable().optional(),
})

// GET /api/v1/orgs/:orgId/media
mediaRoute.get('/', async (c) => {
  const organizationId = c.get('organizationId')

  const assets = await db
    .select({
      id: mediaAssets.id,
      contentItemId: mediaAssets.contentItemId,
      contentTitle: contentItems.title,
      title: mediaAssets.title,
      mediaType: mediaAssets.mediaType,
      createdAt: mediaAssets.createdAt,
    })
    .from(mediaAssets)
    .leftJoin(contentItems, eq(mediaAssets.contentItemId, contentItems.id))
    .where(eq(mediaAssets.organizationId, organizationId))
    .orderBy(desc(mediaAssets.createdAt))

  const versions = await db
    .select()
    .from(mediaVersions)
    .where(eq(mediaVersions.organizationId, organizationId))
    .orderBy(desc(mediaVersions.versionNumber))

  const result = assets.map((asset) => ({
    ...asset,
    versions: versions.filter((v) => v.mediaAssetId === asset.id),
  }))

  return ok(c, result)
})

// POST /api/v1/orgs/:orgId/media/upload-url — Generate private S3 storage key & signed URL metadata
mediaRoute.post('/upload-url', requirePermission('media:upload'), async (c) => {
  const organizationId = c.get('organizationId')
  const body = await c.req.json()
  const parsed = uploadUrlSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Permintaan upload URL tidak valid.', 400)
  }

  const safeName = parsed.data.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
  const storageKey = `orgs/${organizationId}/content/${parsed.data.contentItemId}/${Date.now()}-${safeName}`
  const s3Endpoint = process.env.S3_ENDPOINT ?? 'http://localhost:9000'
  const bucket = process.env.S3_BUCKET ?? 'creativeflow-media'

  return ok(c, {
    storageKey,
    uploadUrl: `${s3Endpoint}/${bucket}/${storageKey}`,
    expiresInSeconds: 900,
  })
})

// POST /api/v1/orgs/:orgId/media — Simpan versi media baru (tanpa menimpa versi lama)
mediaRoute.post('/', requirePermission('media:upload'), async (c) => {
  const organizationId = c.get('organizationId')
  const currentUser = c.get('user')
  const body = await c.req.json()
  const parsed = createVersionSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data media tidak valid.', 400, parsed.error.flatten())
  }

  let assetId = parsed.data.mediaAssetId
  if (!assetId) {
    const [createdAsset] = await db
      .insert(mediaAssets)
      .values({
        organizationId,
        contentItemId: parsed.data.contentItemId,
        title: parsed.data.title,
        mediaType: parsed.data.mediaType,
        createdBy: currentUser.id,
      })
      .returning()
    assetId = createdAsset.id
  }

  const [maxVersionRow] = await db
    .select({ maxVer: max(mediaVersions.versionNumber) })
    .from(mediaVersions)
    .where(
      and(eq(mediaVersions.mediaAssetId, assetId), eq(mediaVersions.organizationId, organizationId))
    )

  const nextVersion = Number(maxVersionRow?.maxVer ?? 0) + 1

  const [createdVersion] = await db
    .insert(mediaVersions)
    .values({
      organizationId,
      mediaAssetId: assetId,
      versionNumber: nextVersion,
      storageKey: parsed.data.storageKey,
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      fileSizeBytes: parsed.data.fileSizeBytes,
      notes: parsed.data.notes ?? null,
      uploadedBy: currentUser.id,
    })
    .returning()

  return ok(c, { mediaAssetId: assetId, version: createdVersion }, 201)
})

export default mediaRoute
