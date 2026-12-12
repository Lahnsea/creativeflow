import { Hono } from 'hono'
import { eq, desc } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db'
import { assets, categories, locations, users } from '../db/schema'
import { authMiddleware, requireRole } from '../middleware/auth'

const assetsRoute = new Hono()

// Semua endpoint aset wajib login
assetsRoute.use('/*', authMiddleware)

const assetSchema = z.object({
  code: z.string().min(2),
  name: z.string().min(2),
  categoryId: z.number().int().nullable().optional(),
  locationId: z.number().int().nullable().optional(),
  assignedTo: z.number().int().nullable().optional(),
  condition: z.enum(['baik', 'perlu_perbaikan', 'rusak']).default('baik'),
})

// GET /api/assets — Ambil semua aset + data master kategori & lokasi
assetsRoute.get('/', async (c) => {
  const list = await db
    .select({
      id: assets.id,
      code: assets.code,
      name: assets.name,
      condition: assets.condition,
      categoryId: assets.categoryId,
      categoryName: categories.name,
      locationId: assets.locationId,
      locationName: locations.name,
      assignedTo: assets.assignedTo,
      assigneeName: users.name,
      createdAt: assets.createdAt,
    })
    .from(assets)
    .leftJoin(categories, eq(assets.categoryId, categories.id))
    .leftJoin(locations, eq(assets.locationId, locations.id))
    .leftJoin(users, eq(assets.assignedTo, users.id))
    .orderBy(desc(assets.id))

  return c.json({ data: list })
})

// GET /api/assets/meta — Ambil daftar kategori & lokasi untuk dropdown form
assetsRoute.get('/meta', async (c) => {
  const [categoryList, locationList] = await Promise.all([
    db.select().from(categories),
    db.select().from(locations),
  ])
  return c.json({ categories: categoryList, locations: locationList })
})

// POST /api/assets — Tambah aset baru (Khusus Admin)
assetsRoute.post('/', requireRole('admin'), async (c) => {
  const body = await c.req.json()
  const parsed = assetSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Data aset tidak valid', details: parsed.error.flatten() }, 400)
  }

  try {
    const [created] = await db.insert(assets).values(parsed.data).returning()
    return c.json({ data: created }, 201)
  } catch {
    return c.json({ error: 'Kode aset sudah terdaftar atau data referensi tidak valid' }, 409)
  }
})

// PUT /api/assets/:id — Update aset (Admin & Teknisi)
assetsRoute.put('/:id', requireRole('admin', 'teknisi'), async (c) => {
  const id = Number(c.req.param('id'))
  const body = await c.req.json()
  const parsed = assetSchema.partial().safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Data update tidak valid' }, 400)
  }

  const [updated] = await db.update(assets).set(parsed.data).where(eq(assets.id, id)).returning()
  if (!updated) return c.json({ error: 'Aset tidak ditemukan' }, 404)

  return c.json({ data: updated })
})

// DELETE /api/assets/:id — Hapus aset (Khusus Admin)
assetsRoute.delete('/:id', requireRole('admin'), async (c) => {
  const id = Number(c.req.param('id'))
  const [deleted] = await db.delete(assets).where(eq(assets.id, id)).returning()
  if (!deleted) return c.json({ error: 'Aset tidak ditemukan' }, 404)

  return c.json({ message: 'Aset berhasil dihapus' })
})

export default assetsRoute