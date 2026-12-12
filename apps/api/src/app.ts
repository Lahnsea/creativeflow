import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { checkDatabaseConnection } from '@creativeflow/database'
import type { HealthStatus } from '@creativeflow/shared'
import { env } from './config/env'
import { auth } from './lib/auth'
import { fail, ok } from './lib/response'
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

v1.get('/auth/me', requireAuth, (c) => {
  return ok(c, {
    user: c.get('user'),
    session: c.get('session'),
  })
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
