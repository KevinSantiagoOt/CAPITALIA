import { Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import prisma from '../lib/prisma'
import { firmarToken } from '../lib/token'
import { enviarCorreo, plantillaCorreo, escaparHtml } from '../lib/correo'
import { enviarCodigo, comprobarCodigo } from '../services/codigoService'
import { passwordSegura, MENSAJE_PASSWORD } from '../lib/password'

// Hash de una contraseña cualquiera: si el correo no existe se compara contra este, así el login
// tarda lo mismo y no se puede averiguar qué correos están registrados midiendo el tiempo
const HASH_FALSO = bcrypt.hashSync('capitalia-correo-inexistente', 10)

// Respuesta igual exista o no el correo: nadie puede usar estas rutas para averiguar quién tiene cuenta
const MENSAJE_CODIGO_ENVIADO = 'Si el correo es correcto, te llegará un código en unos segundos. Revisa también la carpeta de spam.'

// Los correos se guardan en minúsculas
const leerEmail = (body: Record<string, unknown>) => String(body.email ?? '').trim().toLowerCase()
const emailValido = (email: string) => email.length <= 150 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
const sesion = (usuario: { id: string; email: string; password: string; nombre: string }) =>
  ({ token: firmarToken(usuario), nombre: usuario.nombre, id: usuario.id })

// LOGIN
export const login = async (req: Request, res: Response) => {
  try {
    const password = String(req.body.password ?? '')
    const email = leerEmail(req.body)

    const usuario = await prisma.usuario.findUnique({ where: { email } })
    const passwordValido = await bcrypt.compare(password, usuario?.password ?? HASH_FALSO)
    if (!usuario || !passwordValido) {
      return res.status(401).json({ message: 'Credenciales inválidas' })
    }

    // Contraseña correcta pero sin confirmar el correo: se reenvía el código y la app abre esa pantalla
    if (!usuario.emailVerificado) {
      await enviarCodigo(usuario, 'verificar')
      return res.status(403).json({
        message: 'Confirma tu correo con el código que te enviamos.',
        codigo: 'CORREO_NO_VERIFICADO',
      })
    }

    res.json(sesion(usuario))
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Error en el servidor' })
  }
}

// CREAR CUENTA: { nombre, email, password }
// Crea la cuenta sin verificar y envía un código al correo
export const registro = async (req: Request, res: Response) => {
  try {
    const nombre = String(req.body.nombre ?? '').trim()
    const email = leerEmail(req.body)
    const { password } = req.body
    // Casilla "Soy mayor de 18 años y acepto los Términos...": se guarda la fecha como constancia.
    // No se rechaza si falta: las apps sin actualizar todavía no la envían
    const aceptoTerminos = req.body.aceptaTerminos === true ? new Date() : null

    if (!nombre || nombre.length > 100) return res.status(400).json({ message: 'Escribe tu nombre (máximo 100 caracteres)' })
    if (!emailValido(email)) return res.status(400).json({ message: 'El correo no es válido' })
    if (!passwordSegura(password)) return res.status(400).json({ message: MENSAJE_PASSWORD })

    const existente = await prisma.usuario.findUnique({ where: { email } })

    if (existente?.emailVerificado) {
      // Ya hay una cuenta: no se dice en la respuesta, pero se le avisa al dueño por correo
      await enviarCorreo({
        para: email,
        asunto: 'Alguien intentó crear una cuenta con tu correo',
        texto: `Hola, ${existente.nombre}.\n\nAlguien intentó crear una cuenta de Capitalia con este correo, pero ya tienes una. ` +
          `Si fuiste tú y no recuerdas la contraseña, usa "¿Olvidaste tu contraseña?" en la app.\n\nCapitalia`,
        html: plantillaCorreo(
          `<p>Hola, ${escaparHtml(existente.nombre)}.</p>` +
          `<p>Alguien intentó crear una cuenta de Capitalia con este correo, pero ya tienes una.</p>` +
          `<p>Si fuiste tú y no recuerdas la contraseña, usa "¿Olvidaste tu contraseña?" en la app.</p>`),
      })
      return res.json({ message: MENSAJE_CODIGO_ENVIADO })
    }

    const hash = await bcrypt.hash(password, 10)
    // Si ya se había registrado pero no confirmó, se actualizan sus datos y se envía otro código
    const usuario = existente
      ? await prisma.usuario.update({ where: { id: existente.id }, data: { nombre, password: hash, aceptoTerminos } })
      : await prisma.usuario.create({ data: { nombre, email, password: hash, emailVerificado: false, aceptoTerminos } })

    await enviarCodigo(usuario, 'verificar')
    res.json({ message: MENSAJE_CODIGO_ENVIADO })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'No se pudo crear la cuenta. Intenta de nuevo.' })
  }
}

// CORREO DE BIENVENIDA: se envía una sola vez, cuando la cuenta nueva confirma su correo
const enviarBienvenida = (nombre: string, email: string) =>
  enviarCorreo({
    para: email,
    asunto: 'Bienvenido a Capitalia',
    texto:
      `Hola, ${nombre}.\n\nTu cuenta de Capitalia ya está lista. Así empiezas:\n\n` +
      `1. Registra a tus deudores: nombre, cédula y teléfono.\n` +
      `2. Crea sus préstamos, con o sin interés. Si cobras interés, la app crea sola la cuota de cada mes.\n` +
      `3. Marca los pagos y los abonos, y guarda la foto o el PDF de cada letra.\n` +
      `4. Activa los recordatorios para que te avisemos antes de que venza cada cuota.\n\n` +
      `Puedes volver a ver la guía cuando quieras en Ajustes, Cómo funciona.\n\n` +
      `Si tienes dudas, responde este correo o escríbenos a soporte@capitaliaapp.com.\n\nCapitalia`,
    html: plantillaCorreo(
      `<p>Hola, ${escaparHtml(nombre)}.</p>` +
      `<p>Tu cuenta de Capitalia ya está lista. Así empiezas:</p>` +
      `<ol style="padding-left:20px;line-height:1.6">` +
      `<li><strong>Registra a tus deudores:</strong> nombre, cédula y teléfono.</li>` +
      `<li><strong>Crea sus préstamos</strong>, con o sin interés. Si cobras interés, la app crea sola la cuota de cada mes.</li>` +
      `<li><strong>Marca los pagos y los abonos</strong>, y guarda la foto o el PDF de cada letra.</li>` +
      `<li><strong>Activa los recordatorios</strong> para que te avisemos antes de que venza cada cuota.</li>` +
      `</ol>` +
      `<p>Puedes volver a ver la guía cuando quieras en <strong>Ajustes, Cómo funciona</strong>.</p>` +
      `<p>Si tienes dudas, responde este correo o escríbenos a <a href="mailto:soporte@capitaliaapp.com">soporte@capitaliaapp.com</a>.</p>`),
  })

// CONFIRMAR EL CORREO: { email, codigo } -> inicia sesión
export const verificarCorreo = async (req: Request, res: Response) => {
  try {
    const email = leerEmail(req.body)
    const codigo = String(req.body.codigo ?? '').trim()

    const usuario = await prisma.usuario.findUnique({ where: { email } })
    if (!usuario || usuario.emailVerificado) {
      return res.status(400).json({ message: 'El código no es correcto.' })
    }

    const resultado = await comprobarCodigo(usuario.id, 'verificar', codigo)
    if (!resultado.ok) return res.status(400).json({ message: resultado.motivo })

    const verificado = await prisma.usuario.update({ where: { id: usuario.id }, data: { emailVerificado: true } })
    res.json(sesion(verificado))

    // Correo de bienvenida: va después de responder y sin esperar, así un fallo del correo
    // nunca impide entrar a la app
    enviarBienvenida(verificado.nombre, verificado.email).catch((error) => console.error('Bienvenida:', error))
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Error en el servidor' })
  }
}

// REENVIAR EL CODIGO: { email, tipo: "verificar" | "recuperar" }
export const reenviarCodigo = async (req: Request, res: Response) => {
  try {
    const email = leerEmail(req.body)
    const tipo = req.body.tipo === 'recuperar' ? 'recuperar' : 'verificar'

    const usuario = await prisma.usuario.findUnique({ where: { email } })
    // "verificar" solo para cuentas sin confirmar; "recuperar" solo para cuentas confirmadas
    if (usuario && (tipo === 'verificar') !== usuario.emailVerificado) {
      await enviarCodigo(usuario, tipo)
    }
    res.json({ message: MENSAJE_CODIGO_ENVIADO })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'No se pudo enviar el código. Intenta de nuevo.' })
  }
}

// OLVIDE MI CONTRASEÑA: { email } -> envía un código si la cuenta existe
export const recuperarPassword = async (req: Request, res: Response) => {
  try {
    const email = leerEmail(req.body)
    const usuario = await prisma.usuario.findUnique({ where: { email } })
    if (usuario?.emailVerificado) await enviarCodigo(usuario, 'recuperar')
    res.json({ message: MENSAJE_CODIGO_ENVIADO })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'No se pudo enviar el código. Intenta de nuevo.' })
  }
}

// CONTRASEÑA NUEVA CON EL CODIGO: { email, codigo, password } -> inicia sesión
// Cambiar la contraseña cierra todas las demás sesiones (ver lib/token.ts)
export const restablecerPassword = async (req: Request, res: Response) => {
  try {
    const email = leerEmail(req.body)
    const codigo = String(req.body.codigo ?? '').trim()
    const { password } = req.body
    if (!passwordSegura(password)) return res.status(400).json({ message: MENSAJE_PASSWORD })

    const usuario = await prisma.usuario.findUnique({ where: { email } })
    if (!usuario || !usuario.emailVerificado) {
      return res.status(400).json({ message: 'El código no es correcto.' })
    }

    const resultado = await comprobarCodigo(usuario.id, 'recuperar', codigo)
    if (!resultado.ok) return res.status(400).json({ message: resultado.motivo })

    const actualizado = await prisma.usuario.update({
      where: { id: usuario.id },
      data: { password: await bcrypt.hash(password, 10) },
    })
    res.json(sesion(actualizado))
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Error en el servidor' })
  }
}
