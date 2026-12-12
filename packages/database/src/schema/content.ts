import { pgTable, text, timestamp, uuid, integer, boolean, index } from 'drizzle-orm/pg-core'
import { organization, user } from './auth'
import { projects } from './project'

export const contentItems = pgTable(
  'content_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    productName: text('product_name'),
    platform: text('platform').default('tiktok').notNull(),
    contentType: text('content_type').default('product_promotion').notNull(),
    stage: text('stage').default('BRIEF').notNull(),
    deadline: timestamp('deadline'),
    scheduledAt: timestamp('scheduled_at'),
    publishedAt: timestamp('published_at'),
    publicationStatus: text('publication_status').default('unscheduled').notNull(),
    manualViews: integer('manual_views').default(0).notNull(),
    manualEngagement: integer('manual_engagement').default(0).notNull(),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('content_items_org_idx').on(t.organizationId),
    index('content_items_project_idx').on(t.projectId),
    index('content_items_stage_idx').on(t.stage),
  ]
)

export const contentBriefs = pgTable(
  'content_briefs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    contentItemId: uuid('content_item_id')
      .notNull()
      .references(() => contentItems.id, { onDelete: 'cascade' })
      .unique(),
    targetAudience: text('target_audience'),
    objective: text('objective'),
    script: text('script'),
    storyboard: text('storyboard'),
    visualReferences: text('visual_references'),
    cta: text('cta'),
    videoDurationSec: integer('video_duration_sec'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('content_briefs_org_idx').on(t.organizationId)]
)

export const statusHistories = pgTable(
  'status_histories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    contentItemId: uuid('content_item_id')
      .notNull()
      .references(() => contentItems.id, { onDelete: 'cascade' }),
    fromStage: text('from_stage'),
    toStage: text('to_stage').notNull(),
    changedBy: text('changed_by').references(() => user.id, { onDelete: 'set null' }),
    note: text('note'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('status_histories_org_idx').on(t.organizationId)]
)

export const workflowStages = pgTable(
  'workflow_stages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    position: integer('position').default(0).notNull(),
    color: text('color').default('#2563EB').notNull(),
    isTerminal: boolean('is_terminal').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('workflow_stages_org_idx').on(t.organizationId)]
)
