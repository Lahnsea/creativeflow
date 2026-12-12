import crypto from 'node:crypto'

interface PresignOptions {
  method: 'GET' | 'PUT'
  storageKey: string
  expiresInSeconds?: number
}

function hmac(key: crypto.BinaryLike, data: string) {
  return crypto.createHmac('sha256', key).update(data).digest()
}

function sha256Hex(data: string) {
  return crypto.createHash('sha256').update(data).digest('hex')
}

/**
 * Generates an AWS Signature V4 presigned URL for S3-compatible private object storage (MinIO, AWS S3, R2).
 */
export function createPresignedS3Url({
  method,
  storageKey,
  expiresInSeconds = 900,
}: PresignOptions): string {
  const endpoint = (process.env.S3_ENDPOINT ?? 'http://localhost:9000').replace(/\/$/, '')
  const bucket = process.env.S3_BUCKET ?? 'creativeflow-media'
  const accessKey = process.env.S3_ACCESS_KEY ?? 'minioadmin'
  const secretKey = process.env.S3_SECRET_KEY ?? 'minioadmin'
  const region = process.env.S3_REGION ?? 'us-east-1'

  const url = new URL(`${endpoint}/${bucket}/${storageKey}`)
  const now = new Date()
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateStamp = amzDate.slice(0, 8)
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`

  url.searchParams.set('X-Amz-Algorithm', 'AWS4-HMAC-SHA256')
  url.searchParams.set('X-Amz-Credential', `${accessKey}/${credentialScope}`)
  url.searchParams.set('X-Amz-Date', amzDate)
  url.searchParams.set('X-Amz-Expires', String(expiresInSeconds))
  url.searchParams.set('X-Amz-SignedHeaders', 'host')

  const canonicalQuery = Array.from(url.searchParams.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&')

  const canonicalRequest = [
    method,
    url.pathname,
    canonicalQuery,
    `host:${url.host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n')

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n')

  const kDate = hmac(`AWS4${secretKey}`, dateStamp)
  const kRegion = hmac(kDate, region)
  const kService = hmac(kRegion, 's3')
  const kSigning = hmac(kService, 'aws4_request')
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex')

  url.searchParams.set('X-Amz-Signature', signature)
  return url.toString()
}
