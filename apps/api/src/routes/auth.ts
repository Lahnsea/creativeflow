import { Hono } from 'hono'
import { sign } from 'hono/jwt'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db'
import { users } from '../db/schema'
import { authMiddleware } from '../middleware/auth'

const auth = new Hono()

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
})

auth.post('/login', async (c) => {
  const body = await c.req.json()
  const parsed = loginSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Format email atau password tidak valid' }, 400)
  }

  const [user] = await db.select().from(users).where(eq(users.email, parsed.data.email)).limit(1)
  if (!user) {
    return c.json({ error: 'Email atau password salah' }, 401)
  }

  const isValid = await Bun.password.verify(parsed.data.password, user.passwordHash)
  if (!isValid) {
    return c.json({ error: 'Email atau password salah' }, 401)
  }

  const token = await sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24, // Berlaku 24 jam
    },
    process.env.JWT_SECRET!
  )

  return c.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  })
})

auth.get('/me', authMiddleware, async (c) => {
  const currentUser = c.get('user')
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .where(eq(users.id, currentUser.id))
    .limit(1)

  return c.json({ user })
})

export default auth
