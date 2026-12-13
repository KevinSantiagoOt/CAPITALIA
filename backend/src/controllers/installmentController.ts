import { Request, Response } from "express"
import prisma from "../lib/prisma"
import { syncInstallments, actualizarEstadoPorCuotas } from "../services/installmentService"

// ACTUALIZAR CUOTA
export const updateInstallment = async (req: Request, res: Response) => {
    try{
        const usuarioId = res.locals.usuarioId as string
        const {id} = req.params
        const idStrg = String(id)
        const {pagado, fechaPago} = req.body

        // La cuota tiene que ser de un préstamo del mismo prestamista
        const existe = await prisma.cuota.findFirst({ where: { id: idStrg, prestamo: { usuarioId } } })
        if (!existe) {
            return res.status(404).json({ message: "No se encontro la cuota" })
        }
        if (typeof pagado !== "boolean") {
            return res.status(400).json({ message: "Falta indicar si la cuota está pagada" })
        }

        // La app envía el día del pago como "AAAA-MM-DD" (puede ser anterior a hoy si lo anotó después).
        // Si se marca como pagada sin fecha, se toma la de hoy; si se desmarca, se borra
        let fechaPagoFinal = fechaPago
        if (typeof fechaPago === "string") {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaPago)) {
                return res.status(400).json({ message: "La fecha de pago no es válida" })
            }
            fechaPagoFinal = new Date(`${fechaPago}T00:00:00Z`) // Prisma necesita un Date, no el texto
        }
        if (fechaPago === undefined && pagado === true) fechaPagoFinal = new Date()
        if (fechaPago === undefined && pagado === false) fechaPagoFinal = null

        const updatedInstallment = await prisma.cuota.update({
            where: { id: idStrg },
            data: { pagado, fechaPago: fechaPagoFinal }
        })

        // Desmarcar un pago anticipado en un préstamo sin fecha fin: la cuota siguiente se había
        // creado por ese pago, así que sobra. Se borran las sin pagar posteriores a esta cuota
        // (solo si esta no ha vencido; si ya venció, las siguientes son meses reales)
        if (pagado === false) {
            const hoy = new Date()
            const hoyUTC = new Date(Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()))
            const prestamo = await prisma.prestamo.findUnique({ where: { id: existe.prestamoId } })
            if (prestamo && !prestamo.fechaFinPlazo && existe.fechaVencimiento >= hoyUTC) {
                await prisma.cuota.deleteMany({
                    where: { prestamoId: existe.prestamoId, pagado: false, fechaVencimiento: { gt: existe.fechaVencimiento } }
                })
            }
        }

        // Si ya devolvió el capital, al pagar la última cuota pendiente el préstamo se cierra solo
        await actualizarEstadoPorCuotas(updatedInstallment.prestamoId)

        res.json(updatedInstallment)
    } catch(error) {
        res.status(404).json({ message: "No se encontro la cuota" })
    }
}

// VER CUOTAS QUE VENCEN EN EL ACTUAL MES
// El :usuarioId de la URL se ignora; se usa el del token
export const getInstallmentsDueThisMonth = async (req: Request, res: Response) => {
    try {
        const usuarioId = res.locals.usuarioId as string
        await syncInstallments(usuarioId)
        // Sin pagar, desde hoy hasta fin de mes (las de días anteriores ya salen en "vencidas")
        const ahora = new Date()
        const inicioDeHoy = new Date(Date.UTC(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()))
        const inicioMesSiguiente = new Date(Date.UTC(ahora.getFullYear(), ahora.getMonth() + 1, 1))
        const cuotas = await prisma.cuota.findMany({
            where: {
                prestamo: {usuarioId},
                pagado: false,
                fechaVencimiento: {
                gte: inicioDeHoy,
                lt: inicioMesSiguiente
            }
            },
            orderBy: { fechaVencimiento: "asc" },
            include:{
                prestamo: {
                    include: {
                        deudor: true
                    }
                }
            }
        })
        res.json(cuotas)
    } catch(error) {
        console.error(error)
        res.status(500).json({ message: "Error en el servidor" })
    }
}

// INTERESES DEL MES: de las cuotas que vencen este mes, cuánto se esperaba y cuánto ya se cobró
// (incluye préstamos que ya se cerraron)
export const getCollectedThisMonth = async (req: Request, res: Response) => {
    try {
        const usuarioId = res.locals.usuarioId as string // el :usuarioId de la URL se ignora
        const ahora = new Date()
        const inicioMes = new Date(Date.UTC(ahora.getFullYear(), ahora.getMonth(), 1))
        const inicioMesSiguiente = new Date(Date.UTC(ahora.getFullYear(), ahora.getMonth() + 1, 1))

        // Solo las cuotas que VENCEN este mes, sin importar cuándo se marcaron: así un préstamo viejo
        // registrado hoy no suma como cobrado en este mes lo que se cobró en meses anteriores
        await syncInstallments(usuarioId)
        const delMes = { prestamo: { usuarioId }, fechaVencimiento: { gte: inicioMes, lt: inicioMesSiguiente } }

        const [esperado, cobrado] = await Promise.all([
            prisma.cuota.aggregate({ where: delMes, _sum: { montoInteres: true }, _count: true }),
            prisma.cuota.aggregate({ where: { ...delMes, pagado: true }, _sum: { montoInteres: true }, _count: true }),
        ])
        res.json({
            total: cobrado._sum.montoInteres ?? 0, // cobrado de las cuotas del mes
            cuotas: cobrado._count,
            esperado: esperado._sum.montoInteres ?? 0, // lo que suman todas las cuotas del mes
            totalCuotas: esperado._count,
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({ message: "Error en el servidor" })
    }
}

// VER CUOTAS VENCIDAS
// El :usuarioId de la URL se ignora; se usa el del token
export const getInstallmentsVencidas = async (req: Request, res: Response) => {
    try {
        const usuarioId = res.locals.usuarioId as string
        await syncInstallments(usuarioId)
        // Vencida = antes de hoy. Se compara contra el inicio del día porque las fechas no tienen hora;
        // con la hora actual, una cuota de hoy saldría vencida desde la medianoche
        const ahora = new Date()
        const inicioDeHoy = new Date(Date.UTC(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()))
        const cuotas = await prisma.cuota.findMany({
            where: {
                prestamo: {usuarioId},
                fechaVencimiento: {
                lt: inicioDeHoy,
            },
            pagado: false,
            },
            include: {
                prestamo: {
                    include: {
                        deudor: true
                    }
                }
            }
        })
        res.json(cuotas)
    } catch(error) {
        console.error(error)
        res.status(500).json({ message: "Error en el servidor" })
    }
}
