import { Hono } from 'hono'
import { eq, desc } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db'
import { tickets, assets, users } from '../db/schema'
import { authMiddleware, requireRole } from '../middleware/auth'

const ticketsRoute = new Hono()

ticketsRoute.use('/*', authMiddleware)

const createTicketSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(3),
  assetId: z.number().int().nullable().optional(),
  priority: z.enum(['rendah', 'sedang', 'tinggi', 'kritis']).default('sedang'),
})

const updateTicketSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
  priority: z.enum(['rendah', 'sedang', 'tinggi', 'kritis']).optional(),
  technicianId: z.number().int().nullable().optional(),
  resolutionNote: z.string().nullable().optional(),
})

// GET /api/tickets — Ambil daftar tiket
ticketsRoute.get('/', async (c) => {
  const list = await db
    .select({
      id: tickets.id,
      ticketNumber: tickets.ticketNumber,
      title: tickets.title,
      description: tickets.description,
      priority: tickets.priority,
      status: tickets.status,
      resolutionNote: tickets.resolutionNote,
      reporterId: tickets.reporterId,
      reporterName: users.name,
      assetId: tickets.assetId,
      assetCode: assets.code,
      assetName: assets.name,
      technicianId: tickets.technicianId,
      createdAt: tickets.createdAt,
      resolvedAt: tickets.resolvedAt,
    })
    .from(tickets)
    .leftJoin(users, eq(tickets.reporterId, users.id))
    .leftJoin(assets, eq(tickets.assetId, assets.id))
    .orderBy(desc(tickets.id))

  return c.json({ data: list })
})

// POST /api/tickets — Buat tiket kendala baru (Semua user yang login)
ticketsRoute.post('/', async (c) => {
  const user = c.get('user') as { id: number }
  const body = await c.req.json()
  const parsed = createTicketSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Data tiket tidak valid', details: parsed.error.flatten() }, 400)
  }

  const ticketNumber = `TCK-${Date.now().toString().slice(-6)}`
  const [created] = await db
    .insert(tickets)
    .values({
      ticketNumber,
      reporterId: user.id,
      assetId: parsed.data.assetId ?? null,
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      status: 'open',
    })
    .returning()

  return c.json({ data: created }, 201)
})

// PUT /api/tickets/:id — Update status/prioritas/catatan tiket (Admin & Teknisi)
ticketsRoute.put('/:id', requireRole('admin', 'teknisi'), async (c) => {
  const id = Number(c.req.param('id'))
  const body = await c.req.json()
  const parsed = updateTicketSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Data pembaruan tiket tidak valid' }, 400)
  }

  const updateData: Record<string, any> = { ...parsed.data }
  if (parsed.data.status === 'resolved' || parsed.data.status === 'closed') {
    updateData.resolvedAt = new Date()
  }

  const [updated] = await db
    .update(tickets)
    .set(updateData)
    .where(eq(tickets.id, id))
    .returning()

  if (!updated) {
    return c.json({ error: 'Tiket tidak ditemukan' }, 404)
  }

  return c.json({ data: updated })
})

// DELETE /api/tickets/:id — Hapus tiket (Khusus Admin)
ticketsRoute.delete('/:id', requireRole('admin'), async (c) => {
  const id = Number(c.req.param('id'))
  const [deleted] = await db.delete(tickets).where(eq(tickets.id, id)).returning()
  if (!deleted) {
    return c.json({ error: 'Tiket tidak ditemukan' }, 404)
  }
  return c.json({ message: 'Tiket berhasil dihapus' })
})

export default ticketsRoute
