import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { checkDatabaseConnection, db } from '@creativeflow/database'
import { user as userTable } from '@creativeflow/database/schema'
import type { HealthStatus } from '@creativeflow/shared'
import { env } from './config/env'
import { auth } from './lib/auth'
import { fail, ok } from './lib/response'
import { rateLimit } from './middleware/rateLimit'
import { requireAuth, type AuthVariables } from './middleware/tenant'
import calendarRoute from './modules/calendar/routes'
import contentRoute from './modules/content/routes'
import dashboardRoute from './modules/dashboard/routes'
import mediaRoute from './modules/media/routes'
import notificationsRoute from './modules/notifications/routes'
import orgsRoute from './modules/organizations/routes'
import projectsRoute from './modules/projects/routes'
import reviewsRoute from './modules/reviews/routes'
import tasksRoute from './modules/tasks/routes'

const app = new Hono<{ Variables: AuthVariables }>()

app.use(
  '/api/*',
  cors({
    origin: (origin) => {
      if (!origin) return env.corsOrigin
      if (origin === env.corsOrigin || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
        return origin
      }
      return env.corsOrigin
    },
    credentials: true,
    allowHeaders: ['Content-Type', 'Authorization', 'x-organization-id'],
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
)

app.onError((err, c) => {
  console.error('[API Error]', err)
  return fail(c, 'INTERNAL_ERROR', 'Terjadi kesalahan internal pada server.', 500)
})

app.notFound((c) => {
  return fail(c, 'NOT_FOUND', 'Endpoint tidak ditemukan.', 404)
})

// Root info
app.get('/', (c) => {
  return ok(c, {
    app: 'CreativeFlow API',
    version: 'v1',
    docs: '/api/v1/health',
  })
})

// Rate limit sensitive auth endpoints (30 requests / minute per IP)
app.use('/api/auth/*', rateLimit({ windowMs: 60_000, max: 30 }))

// Better Auth routes
app.on(['POST', 'GET'], '/api/auth/*', (c) => {
  return auth.handler(c.req.raw)
})

// API v1
const v1 = new Hono<{ Variables: AuthVariables }>()

v1.get('/health', async (c) => {
  const dbConnected = await checkDatabaseConnection()
  const payload: HealthStatus = {
    status: dbConnected ? 'ok' : 'degraded',
    app: 'CreativeFlow API',
    version: '0.1.0',
    database: dbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  }
  return ok(c, payload, dbConnected ? 200 : 503)
})

v1.get('/auth/me', requireAuth, async (c) => {
  const sessionUser = c.get('user')
  const [freshUser] = await db
    .select({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      image: userTable.image,
    })
    .from(userTable)
    .where(eq(userTable.id, sessionUser.id))
    .limit(1)

  return ok(c, {
    user: freshUser ?? sessionUser,
    session: c.get('session'),
  })
})

const updateProfileSchema = z.object({
  name: z.string().min(2).max(100),
  image: z.string().max(1_500_000).nullable().optional(),
})

v1.patch('/auth/me', requireAuth, async (c) => {
  const sessionUser = c.get('user')
  const body = await c.req.json()
  const parsed = updateProfileSchema.safeParse(body)
  if (!parsed.success) {
    return fail(c, 'VALIDATION_ERROR', 'Data profil tidak valid.', 400, parsed.error.flatten())
  }

  const [updated] = await db
    .update(userTable)
    .set({
      name: parsed.data.name.trim(),
      ...(parsed.data.image !== undefined ? { image: parsed.data.image } : {}),
      updatedAt: new Date(),
    })
    .where(eq(userTable.id, sessionUser.id))
    .returning({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      image: userTable.image,
    })

  if (!updated) {
    return fail(c, 'NOT_FOUND', 'User tidak ditemukan.', 404)
  }

  return ok(c, updated)
})

v1.route('/organizations', orgsRoute)
v1.route('/orgs/:orgId/dashboard', dashboardRoute)
v1.route('/orgs/:orgId/projects', projectsRoute)
v1.route('/orgs/:orgId/content', contentRoute)
v1.route('/orgs/:orgId/tasks', tasksRoute)
v1.route('/orgs/:orgId/media', mediaRoute)
v1.route('/orgs/:orgId/reviews', reviewsRoute)
v1.route('/orgs/:orgId/calendar', calendarRoute)
v1.route('/orgs/:orgId/notifications', notificationsRoute)

app.route('/api/v1', v1)

export default app
