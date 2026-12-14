import { Request, Response } from "express"
import { Prisma } from "@prisma/client"
import prisma from "../lib/prisma"

// ABONOS A UN PRESTAMO SIN INTERES (tasa 0)
// Saldo pendiente = monto del préstamo - suma de sus abonos.
// Cuando los abonos completan el monto, el préstamo se cierra solo (queda "pagado", con
// capitalDevuelto = fecha del último abono). Borrar un abono que lo había cerrado lo reabre.

const hoyColombia = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" })

const totalAbonado = async (prestamoId: string, tx: Prisma.TransactionClient = prisma) => {
    const suma = await tx.abono.aggregate({ where: { prestamoId }, _sum: { monto: true } })
    return suma._sum.monto ?? new Prisma.Decimal(0)
}

// REGISTRAR ABONO: POST /api/prestamos/:id/abonos con { monto, fecha: "AAAA-MM-DD" }
export const crearAbono = async (req: Request, res: Response) => {
    try {
        const usuarioId = res.locals.usuarioId as string
        const prestamoId = String(req.params.id)
        const fecha = String(req.body.fecha ?? "")

        if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || isNaN(new Date(`${fecha}T00:00:00Z`).getTime())) {
            return res.status(400).json({ message: "La fecha no es válida" })
        }
        if (fecha > hoyColombia()) {
            return res.status(400).json({ message: "La fecha no puede ser futura" })
        }
        let monto: Prisma.Decimal
        try {
            monto = new Prisma.Decimal(String(req.body.monto ?? "")).toDecimalPlaces(2)
        } catch {
            return res.status(400).json({ message: "El monto no es válido" })
        }
        // "NaN" o "Infinity" pasarían las comparaciones de abajo y romperían la base de datos
        if (!monto.isFinite() || monto.lte(0)) {
            return res.status(400).json({ message: "El abono debe ser mayor a cero" })
        }

        const prestamo = await prisma.prestamo.findFirst({ where: { id: prestamoId, usuarioId } })
        if (!prestamo) {
            return res.status(404).json({ message: "Préstamo no encontrado" })
        }
        if (!prestamo.tasaInteres.isZero()) {
            return res.status(409).json({ message: "Los abonos son solo para préstamos sin interés" })
        }
        if (prestamo.estado !== "activo" || prestamo.capitalDevuelto) {
            return res.status(409).json({ message: "Este préstamo ya está cerrado" })
        }
        if (fecha < prestamo.fechaInicio.toISOString().slice(0, 10)) {
            return res.status(400).json({ message: "La fecha no puede ser anterior al préstamo" })
        }

        const resultado = await prisma.$transaction(async (tx) => {
            const saldo = prestamo.montoCapital.sub(await totalAbonado(prestamoId, tx))
            if (monto.gt(saldo)) {
                return { error: `El abono no puede pasar de lo que debe ($${Number(saldo).toLocaleString("es-CO")})` }
            }
            const fechaAbono = new Date(`${fecha}T00:00:00Z`)
            const abono = await tx.abono.create({ data: { prestamoId, monto, fecha: fechaAbono } })
            const nuevoSaldo = saldo.sub(monto)
            // Pagó todo con abonos: el préstamo se cierra solo
            if (nuevoSaldo.isZero()) {
                await tx.prestamo.update({ where: { id: prestamoId }, data: { estado: "pagado", capitalDevuelto: fechaAbono } })
            }
            return { abono, saldo: nuevoSaldo, cerrado: nuevoSaldo.isZero() }
        })

        if ("error" in resultado) {
            return res.status(400).json({ message: resultado.error })
        }
        res.status(201).json(resultado)
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: "Error en el servidor" })
    }
}

// ELIMINAR ABONO (registrado por error): DELETE /api/abonos/:id
// Si ese abono había completado el monto (el préstamo se cerró por abonos), el préstamo se reabre
export const eliminarAbono = async (req: Request, res: Response) => {
    try {
        const usuarioId = res.locals.usuarioId as string
        const id = String(req.params.id)

        const abono = await prisma.abono.findFirst({ where: { id, prestamo: { usuarioId } }, include: { prestamo: true } })
        if (!abono) {
            return res.status(404).json({ message: "Abono no encontrado" })
        }

        await prisma.$transaction(async (tx) => {
            const cerradoPorAbonos =
                abono.prestamo.estado !== "activo" && (await totalAbonado(abono.prestamoId, tx)).eq(abono.prestamo.montoCapital)
            await tx.abono.delete({ where: { id } })
            if (cerradoPorAbonos) {
                await tx.prestamo.update({ where: { id: abono.prestamoId }, data: { estado: "activo", capitalDevuelto: null } })
            }
        })
        res.json({ message: "Abono eliminado" })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: "Error en el servidor" })
    }
}
