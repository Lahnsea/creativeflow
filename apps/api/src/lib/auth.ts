import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { organization } from 'better-auth/plugins'
import { db } from '@creativeflow/database'
import * as schema from '@creativeflow/database/schema'
import { env } from '../config/env'

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
  }),
  secret: process.env.BETTER_AUTH_SECRET ?? 'creativeflow-dev-secret-change-in-production-32chars',
  baseURL: process.env.BETTER_AUTH_URL ?? `http://localhost:${env.port}`,
  trustedOrigins: [env.corsOrigin, 'http://localhost:5173', 'http://localhost:5174', 'http://127.0.0.1:5173'],
  emailAndPassword: {
    enabled: true,
  },
  plugins: [organization()],
})
