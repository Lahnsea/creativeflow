import { Hono } from 'hono'
import { eq, desc } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db'
import { maintenances, assets, users } from '../db/schema'
import { authMiddleware, requireRole } from '../middleware/auth'

const maintenancesRoute = new Hono()

maintenancesRoute.use('/*', authMiddleware)

const createMaintenanceSchema = z.object({
  assetId: z.number().int(),
  scheduledDate: z.string(),
  actionTaken: z.string().min(3),
  result: z.string().nullable().optional(),
})

const updateMaintenanceSchema = z.object({
  completedDate: z.string().nullable().optional(),
  actionTaken: z.string().min(3).optional(),
  result: z.string().nullable().optional(),
})

// GET /api/maintenances — Ambil daftar jadwal & riwayat maintenance
maintenancesRoute.get('/', async (c) => {
  const list = await db
    .select({
      id: maintenances.id,
      assetId: maintenances.assetId,
      assetCode: assets.code,
      assetName: assets.name,
      technicianId: maintenances.technicianId,
      technicianName: users.name,
      scheduledDate: maintenances.scheduledDate,
      completedDate: maintenances.completedDate,
      actionTaken: maintenances.actionTaken,
      result: maintenances.result,
      createdAt: maintenances.createdAt,
    })
    .from(maintenances)
    .leftJoin(assets, eq(maintenances.assetId, assets.id))
    .leftJoin(users, eq(maintenances.technicianId, users.id))
    .orderBy(desc(maintenances.id))

  return c.json({ data: list })
})

// POST /api/maintenances — Jadwalkan maintenance baru (Admin & Teknisi)
maintenancesRoute.post('/', requireRole('admin', 'teknisi'), async (c) => {
  const user = c.get('user') as { id: number }
  const body = await c.req.json()
  const parsed = createMaintenanceSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Data maintenance tidak valid', details: parsed.error.flatten() }, 400)
  }

  const [created] = await db
    .insert(maintenances)
    .values({
      assetId: parsed.data.assetId,
      technicianId: user.id,
      scheduledDate: new Date(parsed.data.scheduledDate),
      actionTaken: parsed.data.actionTaken,
      result: parsed.data.result ?? null,
    })
    .returning()

  return c.json({ data: created }, 201)
})

// PUT /api/maintenances/:id — Selesaikan / perbarui maintenance (Admin & Teknisi)
maintenancesRoute.put('/:id', requireRole('admin', 'teknisi'), async (c) => {
  const id = Number(c.req.param('id'))
  const body = await c.req.json()
  const parsed = updateMaintenanceSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Data pembaruan maintenance tidak valid' }, 400)
  }

  const updateData: Record<string, any> = {}
  if (parsed.data.actionTaken !== undefined) updateData.actionTaken = parsed.data.actionTaken
  if (parsed.data.result !== undefined) updateData.result = parsed.data.result
  if (parsed.data.completedDate !== undefined) {
    updateData.completedDate = parsed.data.completedDate ? new Date(parsed.data.completedDate) : null
  }

  const [updated] = await db
    .update(maintenances)
    .set(updateData)
    .where(eq(maintenances.id, id))
    .returning()

  if (!updated) {
    return c.json({ error: 'Data maintenance tidak ditemukan' }, 404)
  }

  return c.json({ data: updated })
})

// DELETE /api/maintenances/:id — Hapus data maintenance (Khusus Admin)
maintenancesRoute.delete('/:id', requireRole('admin'), async (c) => {
  const id = Number(c.req.param('id'))
  const [deleted] = await db.delete(maintenances).where(eq(maintenances.id, id)).returning()
  if (!deleted) {
    return c.json({ error: 'Data maintenance tidak ditemukan' }, 404)
  }
  return c.json({ message: 'Data maintenance berhasil dihapus' })
})

export default maintenancesRoute
