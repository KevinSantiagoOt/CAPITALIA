import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { recibirArchivo, uploadDocument, deleteDocument } from '../controllers/documentController'

const router = Router()

// Subir letras gasta espacio en Cloudinary: máximo 40 por hora por conexión
const limiteSubidas = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Subiste demasiadas letras seguidas. Espera un rato e intenta de nuevo.' },
})

// RUTAS DOCUMENTOS (LETRAS)
router.post('/prestamos/:id/documentos', limiteSubidas, recibirArchivo, uploadDocument)
router.delete('/documentos/:id', deleteDocument)
export default router
