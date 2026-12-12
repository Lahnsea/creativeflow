import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

const connectionString =
  process.env.DATABASE_URL ??
  'postgresql://creativeflow:creativeflow_dev_123@localhost:5432/creativeflow'

export const pgClient = postgres(connectionString, {
  max: 10,
  connect_timeout: 3,
})

export const db = drizzle(pgClient, { schema })

export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await db.execute(sql`SELECT 1`)
    return true
  } catch {
    return false
  }
}
