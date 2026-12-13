import { Request, Response, NextFunction } from "express"
import prisma from "../lib/prisma"
import { verificarFirma, huellaPassword } from "../lib/token"

// VERIFICA EL TOKEN Y GUARDA EL ID DEL USUARIO EN res.locals.usuarioId
// Los controladores deben usar ese id y no el que venga en la URL o el body,
// así un prestamista nunca puede ver ni modificar lo de otro.
// Además comprueba que la cuenta siga existiendo y que la contraseña no haya cambiado
// desde que se inició la sesión (ver lib/token.ts)
export const verificarToken = async (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization
    if (!header?.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Token requerido" })
    }

    let datos
    try {
        datos = verificarFirma(header.slice(7))
    } catch (error) {
        return res.status(401).json({ message: "Token inválido o vencido" })
    }

    // Un fallo de la base de datos responde 500, no 401: la app cierra la sesión con un 401
    let usuario
    try {
        usuario = await prisma.usuario.findUnique({ where: { id: datos.id }, select: { password: true } })
    } catch (error) {
        console.error(error)
        return res.status(500).json({ message: "Error en el servidor" })
    }

    if (!usuario) {
        return res.status(401).json({ message: "La cuenta ya no existe" })
    }
    // Los tokens anteriores al 10 dic 2026 no traen huella; vencen solos a los 7 días de emitidos
    if (datos.pwv !== undefined && datos.pwv !== huellaPassword(usuario.password)) {
        return res.status(401).json({ message: "La sesión se cerró porque cambió la contraseña" })
    }
    res.locals.usuarioId = datos.id
    next()
}
