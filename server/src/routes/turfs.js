import { Router } from 'express'
import { notFound } from '../errors.js'

export function turfsRouter({ Turf }) {
  const router = Router()

  router.get('/', async (_req, res) => {
    const turfs = await Turf.find({ active: true }).sort({ name: 1 })
    res.json({ turfs })
  })

  router.get('/:turfId', async (req, res) => {
    const turf = await Turf.findOne({ _id: req.params.turfId, active: true })
    if (!turf) throw notFound('There is no turf at this address.')
    res.json({ turf })
  })

  return router
}
