import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { login, registro, verificarCorreo, reenviarCodigo, recuperarPassword, restablecerPassword } from '../controllers/auth.controller'

const router = Router()

const limite = (minutos: number, limit: number, message: string, skipSuccessfulRequests = false) =>
  rateLimit({
    windowMs: minutos * 60 * 1000,
    limit,
    skipSuccessfulRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message },
  })

// Máximo 10 intentos fallidos de login cada 15 minutos por conexión (los correctos no cuentan)
const limiteLogin = limite(15, 10, 'Demasiados intentos. Espera 15 minutos e intenta de nuevo.', true)
// Cada uno de estos envía un correo: máximo 10 por hora por conexión
const limiteCorreos = limite(60, 10, 'Pediste demasiados códigos. Espera un rato e intenta de nuevo.')
// Escribir códigos: además de los 5 intentos por código, 20 cada 15 minutos por conexión
const limiteCodigos = limite(15, 20, 'Demasiados intentos. Espera 15 minutos e intenta de nuevo.')

// RUTAS DE AUTENTICACION (públicas: no necesitan sesión)
router.post('/login', limiteLogin, login)
router.post('/registro', limiteCorreos, registro)
router.post('/verificar', limiteCodigos, verificarCorreo)
router.post('/reenviar-codigo', limiteCorreos, reenviarCodigo)
router.post('/recuperar', limiteCorreos, recuperarPassword)
router.post('/restablecer', limiteCodigos, restablecerPassword)
export default router
