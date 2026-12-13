import crypto from "crypto"
import jwt from "jsonwebtoken"

// TOKENS DE SESION
// Cada token lleva una "huella" de la contraseña (un resumen del hash, que no permite reconstruirla).
// Si la contraseña cambia, la huella deja de coincidir y todas las sesiones anteriores se cierran;
// si la cuenta se borra, el usuario ya no existe. Así una sesión robada se puede cortar.
export const DURACION_SESION = "60d"

export const huellaPassword = (hashPassword: string) =>
    crypto.createHash("sha256").update(hashPassword).digest("hex").slice(0, 16)

export const firmarToken = (usuario: { id: string; email: string; password: string }) =>
    jwt.sign(
        { id: usuario.id, email: usuario.email, pwv: huellaPassword(usuario.password) },
        process.env.JWT_SECRET as string,
        { algorithm: "HS256", expiresIn: DURACION_SESION }
    )

export type DatosToken = { id: string; pwv?: string }

export const verificarFirma = (token: string) =>
    jwt.verify(token, process.env.JWT_SECRET as string, { algorithms: ["HS256"] }) as DatosToken
