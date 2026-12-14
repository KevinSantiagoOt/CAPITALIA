// CAMBIAR EL CORREO DE UNA CUENTA, DESDE LA TERMINAL
// Uso (en la carpeta backend):  npm run correo
// La app no deja cambiar el correo (haría falta confirmar el nuevo con un código), así que se hace aquí.
// La cuenta queda con el correo nuevo marcado como verificado: úsalo solo con correos que sabes que son de esa persona
import readline from 'readline'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
const preguntar = (texto: string) => new Promise<string>((resolve) => rl.question(texto, resolve))

const main = async () => {
  // Los correos se guardan en minúsculas (el login también los normaliza)
  const actual = (await preguntar('Correo actual de la cuenta: ')).trim().toLowerCase()
  const usuario = await prisma.usuario.findUnique({ where: { email: actual } })
  if (!usuario) throw new Error('No hay ninguna cuenta con ese correo')
  console.log(`Cuenta encontrada: ${usuario.nombre}.`)

  const nuevo = (await preguntar('Correo nuevo: ')).trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nuevo) || nuevo.length > 150) throw new Error('El correo nuevo no es válido')
  if (await prisma.usuario.findUnique({ where: { email: nuevo } })) throw new Error('Ese correo ya lo usa otra cuenta')

  const confirmar = (await preguntar(`Cambiar ${actual} por ${nuevo}? Escribe SI para confirmar: `)).trim()
  if (confirmar !== 'SI') {
    console.log('Cancelado, no se cambió nada.')
    return
  }

  await prisma.usuario.update({ where: { id: usuario.id }, data: { email: nuevo, emailVerificado: true } })
  // Los códigos pendientes eran para el correo anterior
  await prisma.codigoCorreo.deleteMany({ where: { usuarioId: usuario.id } })
  console.log(`Listo: ahora ${usuario.nombre} entra con ${nuevo}. Su contraseña no cambió.`)
}

main()
  .catch((error) => console.log('Error:', error instanceof Error ? error.message : error))
  .finally(async () => {
    rl.close()
    await prisma.$disconnect()
  })
