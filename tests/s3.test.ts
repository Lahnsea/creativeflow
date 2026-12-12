import { describe, expect, it } from 'vitest'
import { createPresignedS3Url } from '../apps/api/src/lib/s3'

describe('S3 SigV4 Presigned URL', () => {
  it('generates valid AWS4-HMAC-SHA256 presigned PUT and GET URLs', () => {
    const putUrl = new URL(
      createPresignedS3Url({
        method: 'PUT',
        storageKey: 'orgs/org-1/content/c-1/video.mp4',
        expiresInSeconds: 600,
      })
    )

    expect(putUrl.searchParams.get('X-Amz-Algorithm')).toBe('AWS4-HMAC-SHA256')
    expect(putUrl.searchParams.get('X-Amz-Expires')).toBe('600')
    expect(putUrl.searchParams.get('X-Amz-Signature')).toMatch(/^[a-f0-9]{64}$/)

    const getUrl = new URL(
      createPresignedS3Url({
        method: 'GET',
        storageKey: 'orgs/org-1/content/c-1/video.mp4',
      })
    )
    expect(getUrl.searchParams.get('X-Amz-Signature')).toMatch(/^[a-f0-9]{64}$/)
  })
})
