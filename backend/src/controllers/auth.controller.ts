import { Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import prisma from '../lib/prisma'
import { firmarToken } from '../lib/token'

// Hash de una contraseña cualquiera: si el correo no existe se compara contra este, así el login
// tarda lo mismo y no se puede averiguar qué correos están registrados midiendo el tiempo
const HASH_FALSO = bcrypt.hashSync('capitalia-correo-inexistente', 10)

// LOGIN
export const login = async (req: Request, res: Response) => {
  try {
    const password = String(req.body.password ?? '')
    // Los correos se guardan en minúsculas (ver profileController)
    const email = String(req.body.email ?? '').trim().toLowerCase()

    const usuario = await prisma.usuario.findUnique({ where: { email } })
    const passwordValido = await bcrypt.compare(password, usuario?.password ?? HASH_FALSO)
    if (!usuario || !passwordValido) {
      return res.status(401).json({ message: 'Credenciales inválidas' })
    }

    res.json({ token: firmarToken(usuario), nombre: usuario.nombre, id: usuario.id })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Error en el servidor' })
  }
}
