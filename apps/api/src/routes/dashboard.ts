import { Hono } from 'hono'
import { db } from '../db'
import { assets, tickets, maintenances } from '../db/schema'
import { authMiddleware } from '../middleware/auth'

const dashboardRoute = new Hono()

dashboardRoute.use('/*', authMiddleware)

dashboardRoute.get('/stats', async (c) => {
  const [allAssets, allTickets, allMaintenances] = await Promise.all([
    db.select().from(assets),
    db.select().from(tickets),
    db.select().from(maintenances),
  ])

  return c.json({
    assets: {
      total: allAssets.length,
      baik: allAssets.filter((a) => a.condition === 'baik').length,
      perluPerbaikan: allAssets.filter((a) => a.condition === 'perlu_perbaikan').length,
      rusak: allAssets.filter((a) => a.condition === 'rusak').length,
    },
    tickets: {
      total: allTickets.length,
      open: allTickets.filter((t) => t.status === 'open').length,
      inProgress: allTickets.filter((t) => t.status === 'in_progress').length,
      resolved: allTickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length,
    },
    maintenances: {
      total: allMaintenances.length,
      upcoming: allMaintenances.filter((m) => !m.completedDate).length,
    },
  })
})

export default dashboardRoute