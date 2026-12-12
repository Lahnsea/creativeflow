import { pgTable, serial, varchar, text, timestamp, integer, pgEnum } from 'drizzle-orm/pg-core'

export const userRoleEnum = pgEnum('user_role', ['admin', 'teknisi', 'karyawan'])
export const assetConditionEnum = pgEnum('asset_condition', ['baik', 'perlu_perbaikan', 'rusak'])
export const ticketPriorityEnum = pgEnum('ticket_priority', ['rendah', 'sedang', 'tinggi', 'kritis'])
export const ticketStatusEnum = pgEnum('ticket_status', ['open', 'in_progress', 'resolved', 'closed'])

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 120 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: userRoleEnum('role').default('karyawan').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 80 }).notNull().unique(),
})

export const locations = pgTable('locations', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull().unique(),
})

export const assets = pgTable('assets', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 30 }).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),
  categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
  locationId: integer('location_id').references(() => locations.id, { onDelete: 'set null' }),
  assignedTo: integer('assigned_to').references(() => users.id, { onDelete: 'set null' }),
  condition: assetConditionEnum('condition').default('baik').notNull(),
  purchasedAt: timestamp('purchased_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const tickets = pgTable('tickets', {
  id: serial('id').primaryKey(),
  ticketNumber: varchar('ticket_number', { length: 30 }).notNull().unique(),
  reporterId: integer('reporter_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  assetId: integer('asset_id').references(() => assets.id, { onDelete: 'set null' }),
  technicianId: integer('technician_id').references(() => users.id, { onDelete: 'set null' }),
  title: varchar('title', { length: 150 }).notNull(),
  description: text('description').notNull(),
  priority: ticketPriorityEnum('priority').default('sedang').notNull(),
  status: ticketStatusEnum('status').default('open').notNull(),
  resolutionNote: text('resolution_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  resolvedAt: timestamp('resolved_at'),
})

export const maintenances = pgTable('maintenances', {
  id: serial('id').primaryKey(),
  assetId: integer('asset_id').references(() => assets.id, { onDelete: 'cascade' }).notNull(),
  technicianId: integer('technician_id').references(() => users.id, { onDelete: 'set null' }),
  scheduledDate: timestamp('scheduled_date').notNull(),
  completedDate: timestamp('completed_date'),
  actionTaken: text('action_taken').notNull(),
  result: text('result'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})
