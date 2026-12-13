import { Router } from 'express'
import { updateInstallment, getInstallmentsDueThisMonth, getInstallmentsVencidas, getCollectedThisMonth } from '../controllers/installmentController'

const router = Router()

// RUTAS DE CUOTAS
// Solo las que usa la app: las cuotas las crea y borra el backend (installmentService),
// nunca la app directamente
router.put('/cuotas/:id', updateInstallment)
router.get('/cuotas/prestamo/:usuarioId/vencenpronto', getInstallmentsDueThisMonth)
router.get('/cuotas/prestamo/:usuarioId/vencidas', getInstallmentsVencidas)
router.get('/cuotas/prestamo/:usuarioId/cobradasmes', getCollectedThisMonth)
export default router
