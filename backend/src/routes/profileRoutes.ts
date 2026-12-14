import { Router } from 'express'
import { getProfile, updateProfile, changePassword, deleteAccount, pedirCodigoPassword } from '../controllers/profileController'

const router = Router()

// RUTAS DEL PERFIL DEL USUARIO (el usuario sale del token)
router.get('/perfil', getProfile)
router.put('/perfil', updateProfile)
router.post('/perfil/password/codigo', pedirCodigoPassword)
router.put('/perfil/password', changePassword)
router.post('/perfil/eliminar', deleteAccount)
export default router
