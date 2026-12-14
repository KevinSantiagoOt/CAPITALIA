// ENVIO DE CORREOS CON RESEND (https://resend.com), por su API: no hace falta instalar nada
// Variables:
//  - RESEND_API_KEY: la clave de Resend (solo en backend/.env y en Railway, nunca en el código)
//  - CORREO_REMITENTE: ej. "Capitalia <no-responder@tudominio.com>" (el dominio debe estar verificado en Resend)
//  - CORREO_RESPUESTA (opcional): a dónde llegan las respuestas, ej. "soporte@tudominio.com"
//    (reenviado a Gmail con Cloudflare Email Routing; además ayuda a que no caigan en spam)
// Sin RESEND_API_KEY (en el PC) no se envía nada: el correo se muestra en la terminal para poder probar

type Correo = { para: string; asunto: string; html: string; texto: string }

export const enviarCorreo = async ({ para, asunto, html, texto }: Correo) => {
    const clave = process.env.RESEND_API_KEY
    if (!clave) {
        console.log(`\n[correo sin enviar: falta RESEND_API_KEY]\nPara: ${para}\nAsunto: ${asunto}\n${texto}\n`)
        return
    }

    const respuesta = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/json" },
        body: JSON.stringify({
            from: process.env.CORREO_REMITENTE ?? "Capitalia <onboarding@resend.dev>",
            ...(process.env.CORREO_RESPUESTA ? { reply_to: process.env.CORREO_RESPUESTA } : {}),
            to: [para],
            subject: asunto,
            html,
            text: texto,
        }),
    })
    if (!respuesta.ok) {
        throw new Error(`Resend respondió ${respuesta.status}: ${await respuesta.text()}`)
    }
}

// El nombre lo escribe la persona: se escapa para que no pueda meter HTML (enlaces falsos) en un
// correo enviado desde nuestro dominio
export const escaparHtml = (texto: string) =>
    texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")

// PLANTILLA DE LOS CORREOS DE CAPITALIA (sencilla, para que se vea bien en cualquier correo)
// "parrafos" ya debe venir escapado
export const plantillaCorreo = (parrafosHtml: string) => `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111827">
  <p style="font-size:18px;font-weight:bold;letter-spacing:3px;margin:0 0 24px">CAPITALIA</p>
  ${parrafosHtml}
</div>`

// CORREO CON EL CODIGO
export const correoConCodigo = (nombre: string, motivo: string, codigo: string) => {
    const texto =
        `Hola, ${nombre}.\n\n${motivo}\n\nTu código es: ${codigo}\n\n` +
        `Vence en 15 minutos. Si no fuiste tú, ignora este correo.\n\nCapitalia`
    const html = plantillaCorreo(`
  <p style="margin:0 0 8px">Hola, ${escaparHtml(nombre)}.</p>
  <p style="margin:0 0 24px">${escaparHtml(motivo)}</p>
  <p style="margin:0 0 8px;color:#6b7280;font-size:14px">Tu código es:</p>
  <p style="font-size:34px;font-weight:bold;letter-spacing:8px;margin:0 0 24px">${codigo}</p>
  <p style="color:#6b7280;font-size:13px;margin:0">Vence en 15 minutos. Si no fuiste tú, ignora este correo.</p>`)
    return { texto, html }
}
