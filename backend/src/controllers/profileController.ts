import { Request, Response } from "express"
import bcrypt from "bcryptjs"
import prisma from "../lib/prisma"
import { firmarToken } from "../lib/token"
import { borrarArchivosDePrestamos } from "./documentController"

// VER MI PERFIL (nunca devuelve la contraseña)
export const getProfile = async (req: Request, res: Response) => {
    try {
        const usuarioId = res.locals.usuarioId as string
        const usuario = await prisma.usuario.findUnique({
            where: { id: usuarioId },
            select: { id: true, nombre: true, email: true }
        })
        if (!usuario) {
            return res.status(404).json({ message: "Usuario no encontrado" })
        }
        res.json(usuario)
    } catch (error) {
        res.status(500).json({ error: "Error en el servidor" })
    }
}

// EDITAR EL NOMBRE
// El correo no se cambia desde la app: sin confirmar el nuevo con un código, quien tuviera el
// celular desbloqueado podría poner su correo y quedarse con la cuenta (si llega "email", se ignora)
export const updateProfile = async (req: Request, res: Response) => {
    try {
        const usuarioId = res.locals.usuarioId as string
        const nombre = String(req.body.nombre ?? "").trim()

        if (!nombre || nombre.length > 100) {
            return res.status(400).json({ message: "Escribe tu nombre (máximo 100 caracteres)" })
        }

        const usuario = await prisma.usuario.update({
            where: { id: usuarioId },
            data: { nombre },
            select: { id: true, nombre: true, email: true }
        })
        res.json(usuario)
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: "Error en el servidor" })
    }
}

// ELIMINAR MI CUENTA: { password }. Apple y Google lo exigen a las apps que permiten crear cuentas.
// Borra primero las letras en Cloudinary y luego la cuenta: la BD borra en cascada deudores,
// préstamos, cuotas, documentos y códigos. Pide la contraseña, para que no se haga por error
// o con el celular desbloqueado en manos de otro
export const deleteAccount = async (req: Request, res: Response) => {
    try {
        const usuarioId = res.locals.usuarioId as string
        const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId } })
        if (!usuario) {
            return res.status(404).json({ message: "Usuario no encontrado" })
        }

        // 400 y no 401: un 401 haría que la app cierre la sesión
        const valida = await bcrypt.compare(String(req.body.password ?? ""), usuario.password)
        if (!valida) {
            return res.status(400).json({ message: "La contraseña no es correcta" })
        }

        const prestamos = await prisma.prestamo.findMany({ where: { usuarioId }, select: { id: true } })
        await borrarArchivosDePrestamos(prestamos.map((p) => p.id))
        await prisma.usuario.delete({ where: { id: usuarioId } })
        res.json({ message: "Cuenta eliminada" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: "No se pudo eliminar la cuenta. Intenta de nuevo." })
    }
}

// CAMBIAR CONTRASEÑA: exige la actual, para que nadie la cambie con el celular desbloqueado
export const changePassword = async (req: Request, res: Response) => {
    try {
        const usuarioId = res.locals.usuarioId as string
        const { actual, nueva } = req.body

        if (typeof nueva !== "string" || nueva.length < 8) {
            return res.status(400).json({ message: "La nueva contraseña debe tener al menos 8 caracteres" })
        }

        const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId } })
        if (!usuario) {
            return res.status(404).json({ message: "Usuario no encontrado" })
        }

        // 400 y no 401: un 401 haría que la app cierre la sesión
        const actualValida = await bcrypt.compare(String(actual ?? ""), usuario.password)
        if (!actualValida) {
            return res.status(400).json({ message: "La contraseña actual no es correcta" })
        }

        const hashed = await bcrypt.hash(nueva, 10)
        const actualizado = await prisma.usuario.update({ where: { id: usuarioId }, data: { password: hashed } })
        // Cambiar la contraseña cierra todas las sesiones (ver lib/token.ts), incluida esta:
        // se devuelve un token nuevo para que este celular siga dentro
        res.json({ message: "Contraseña actualizada", token: firmarToken(actualizado) })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Error en el servidor" })
    }
}
