import { Router } from 'express'
import { crearAbono, eliminarAbono } from '../controllers/abonoController'

const router = Router()

// RUTAS DE ABONOS (préstamos sin interés)
router.post('/prestamos/:id/abonos', crearAbono)
router.delete('/abonos/:id', eliminarAbono)
export default router
