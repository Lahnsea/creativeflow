export interface AppConfig {
  port: number
  corsOrigin: string
  databaseUrl: string
}

export function getAppConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  return {
    port: Number(env.API_PORT ?? 3000),
    corsOrigin: env.CORS_ORIGIN ?? 'http://localhost:5173',
    databaseUrl:
      env.DATABASE_URL ??
      'postgresql://creativeflow:creativeflow_dev_123@localhost:5432/creativeflow',
  }
}
