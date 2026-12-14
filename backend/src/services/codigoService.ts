import crypto from "crypto"
import prisma from "../lib/prisma"
import { enviarCorreo, correoConCodigo } from "../lib/correo"

// CODIGOS DE 6 DIGITOS POR CORREO (crear cuenta, recuperar contraseña y cambiarla desde Ajustes)
// Se guarda solo un resumen cifrado del código (con JWT_SECRET de sal): ni con la base de datos
// se puede leer. Vence a los 15 minutos, admite 5 intentos y solo vale el último enviado
// "cambiar": cambiar la contraseña desde Ajustes, con la sesión abierta
export type TipoCodigo = "verificar" | "recuperar" | "cambiar"

const MINUTOS_VIGENCIA = 15
const MAX_INTENTOS = 5
const SEGUNDOS_ENTRE_ENVIOS = 60

const MOTIVO: Record<TipoCodigo, { asunto: string; texto: string }> = {
    verificar: { asunto: "Tu código para crear la cuenta", texto: "Escribe este código en la app para terminar de crear tu cuenta de Capitalia." },
    recuperar: { asunto: "Tu código para cambiar la contraseña", texto: "Escribe este código en la app para crear una contraseña nueva." },
    cambiar: { asunto: "Tu código para cambiar la contraseña", texto: "Escribe este código en la app para confirmar que eres tú y cambiar tu contraseña." },
}

const resumir = (codigo: string) =>
    crypto.createHash("sha256").update(`${codigo}:${process.env.JWT_SECRET}`).digest("hex")

// CREA UN CODIGO NUEVO (borra los anteriores del mismo tipo) Y LO ENVIA
// Devuelve false si se pidió otro hace menos de un minuto (para no llenar el correo de nadie)
export const enviarCodigo = async (usuario: { id: string; nombre: string; email: string }, tipo: TipoCodigo) => {
    const anterior = await prisma.codigoCorreo.findFirst({
        where: { usuarioId: usuario.id, tipo },
        orderBy: { createdAt: "desc" },
    })
    if (anterior && Date.now() - anterior.createdAt.getTime() < SEGUNDOS_ENTRE_ENVIOS * 1000) return false

    const codigo = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0")
    await prisma.$transaction([
        prisma.codigoCorreo.deleteMany({ where: { usuarioId: usuario.id, tipo } }),
        prisma.codigoCorreo.create({
            data: {
                usuarioId: usuario.id,
                tipo,
                codigoHash: resumir(codigo),
                expira: new Date(Date.now() + MINUTOS_VIGENCIA * 60 * 1000),
            },
        }),
    ])

    const { asunto, texto } = MOTIVO[tipo]
    const correo = correoConCodigo(usuario.nombre, texto, codigo)
    await enviarCorreo({ para: usuario.email, asunto, ...correo })
    return true
}

// COMPRUEBA EL CODIGO. Si es correcto lo borra (solo sirve una vez)
export const comprobarCodigo = async (usuarioId: string, tipo: TipoCodigo, codigo: string) => {
    const guardado = await prisma.codigoCorreo.findFirst({ where: { usuarioId, tipo }, orderBy: { createdAt: "desc" } })
    if (!guardado) return { ok: false as const, motivo: "Pide un código nuevo." }
    if (guardado.expira < new Date()) return { ok: false as const, motivo: "El código venció. Pide uno nuevo." }
    if (guardado.intentos >= MAX_INTENTOS) return { ok: false as const, motivo: "Demasiados intentos. Pide un código nuevo." }

    const correcto = crypto.timingSafeEqual(Buffer.from(resumir(codigo)), Buffer.from(guardado.codigoHash))
    if (!correcto) {
        await prisma.codigoCorreo.update({ where: { id: guardado.id }, data: { intentos: { increment: 1 } } })
        return { ok: false as const, motivo: "El código no es correcto." }
    }

    await prisma.codigoCorreo.deleteMany({ where: { usuarioId, tipo } })
    return { ok: true as const }
}
