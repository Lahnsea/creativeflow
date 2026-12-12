export const ROLES = ['owner', 'admin', 'manager', 'reviewer', 'creator', 'editor'] as const
export type Role = (typeof ROLES)[number]

export const PLATFORMS = ['tiktok', 'instagram', 'youtube', 'facebook', 'other'] as const
export type Platform = (typeof PLATFORMS)[number]

export const CONTENT_TYPES = [
  'affiliate_video',
  'product_promotion',
  'educational_video',
  'brand_awareness',
  'ugc_content',
] as const
export type ContentType = (typeof CONTENT_TYPES)[number]

export const WORKFLOW_STAGES = [
  'BRIEF',
  'SCRIPTING',
  'PRODUCTION',
  'EDITING',
  'IN_REVIEW',
  'REVISION',
  'APPROVED',
  'SCHEDULED',
  'PUBLISHED',
] as const
export type WorkflowStage = (typeof WORKFLOW_STAGES)[number]

export interface ApiSuccessResponse<T> {
  success: true
  data: T
}

export interface ApiErrorResponse {
  success: false
  error: {
    code: string
    message: string
    details?: unknown
  }
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse

export interface HealthStatus {
  status: 'ok' | 'degraded'
  app: string
  version: string
  database: 'connected' | 'disconnected'
  timestamp: string
}
