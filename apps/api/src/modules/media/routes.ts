import { Hono } from 'hono'
import { and, desc, eq, max } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@creativeflow/database'
import { contentItems, mediaAssets, mediaVersions } from '@creativeflow/database/schema'
import { fail, ok } from '../../lib/response'
import { createPresignedS3Url } from '../../lib/s3'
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
  externalUrl: z.string().url().nullable().optional(),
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
  const expiresInSeconds = 900
  const uploadUrl = createPresignedS3Url({
    method: 'PUT',
    storageKey,
    expiresInSeconds,
  })

  return ok(c, {
    storageKey,
    uploadUrl,
    expiresInSeconds,
  })
})

// GET /api/v1/orgs/:orgId/media/:versionId/download-url — Generate signed GET URL untuk file privat
mediaRoute.get('/:versionId/download-url', async (c) => {
  const organizationId = c.get('organizationId')
  const versionId = c.req.param('versionId')

  const [version] = await db
    .select()
    .from(mediaVersions)
    .where(and(eq(mediaVersions.id, versionId), eq(mediaVersions.organizationId, organizationId)))
    .limit(1)

  if (!version) {
    return fail(c, 'NOT_FOUND', 'Versi media tidak ditemukan.', 404)
  }

  const downloadUrl =
    version.externalUrl ??
    createPresignedS3Url({
      method: 'GET',
      storageKey: version.storageKey,
      expiresInSeconds: 900,
    })

  return ok(c, {
    downloadUrl,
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

  let assetId = parsed.data.mediaAssetId
  if (assetId) {
    const [existingAsset] = await db
      .select({ id: mediaAssets.id })
      .from(mediaAssets)
      .where(and(eq(mediaAssets.id, assetId), eq(mediaAssets.organizationId, organizationId)))
      .limit(1)
    if (!existingAsset) {
      return fail(c, 'NOT_FOUND', 'Aset media tidak ditemukan di organisasi ini.', 404)
    }
  } else {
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
    if (!createdAsset) {
      return fail(c, 'INTERNAL_ERROR', 'Gagal membuat aset media.', 500)
    }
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
      externalUrl: parsed.data.externalUrl ?? null,
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      fileSizeBytes: parsed.data.fileSizeBytes,
      notes: parsed.data.notes ?? null,
      uploadedBy: currentUser.id,
    })
    .returning()

  return ok(c, { mediaAssetId: assetId, version: createdVersion }, 201)
})

// DELETE /api/v1/orgs/:orgId/media/:assetId
mediaRoute.delete('/:assetId', requirePermission('media:upload'), async (c) => {
  const organizationId = c.get('organizationId')
  const assetId = c.req.param('assetId')

  const [deleted] = await db
    .delete(mediaAssets)
    .where(and(eq(mediaAssets.id, assetId), eq(mediaAssets.organizationId, organizationId)))
    .returning()

  if (!deleted) {
    return fail(c, 'NOT_FOUND', 'Aset media tidak ditemukan.', 404)
  }

  return ok(c, { deletedId: deleted.id })
})

export default mediaRoute
