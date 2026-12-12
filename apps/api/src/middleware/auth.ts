import { createMiddleware } from 'hono/factory'
import { verify } from 'hono/jwt'

export type AuthUser = {
  id: number
  email: string
  role: 'admin' | 'teknisi' | 'karyawan'
}

export const authMiddleware = createMiddleware<{ Variables: { user: AuthUser } }>(async (c, next) => {
  const authHeader = c.req.header('Authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Token autentikasi tidak ditemukan' }, 401)
  }

  const token = authHeader.split(' ')[1]
  try {
    const payload = await verify(token, process.env.JWT_SECRET!, 'HS256')
    c.set('user', payload as unknown as AuthUser)
    await next()
  } catch {
    return c.json({ error: 'Token tidak valid atau sudah kedaluwarsa' }, 401)
  }
})

export const requireRole = (...allowedRoles: AuthUser['role'][]) => {
  return createMiddleware<{ Variables: { user: AuthUser } }>(async (c, next) => {
    const user = c.get('user')
    if (!user || !allowedRoles.includes(user.role)) {
      return c.json({ error: 'Akses ditolak: role tidak memiliki izin' }, 403)
    }
    await next()
  })
}
