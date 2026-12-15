// REGLAS DE UNA CONTRASEÑA NUEVA (crear cuenta, recuperar, cambiar y el script de usuarios).
// La app muestra las mismas reglas mientras se escribe (mobile/src/utils/password.ts): si cambian aquí, cambiar allá.
// No se aplican al iniciar sesión: las contraseñas viejas siguen sirviendo hasta que se cambien.

export const MENSAJE_PASSWORD =
  'La contraseña debe tener mínimo 8 caracteres, una mayúscula, un número y un símbolo (como . * # !)'

export const passwordSegura = (password: unknown): password is string =>
  typeof password === 'string' &&
  password.length >= 8 &&
  Buffer.byteLength(password) <= 72 && // bcrypt ignora lo que pase de 72 bytes
  /\p{Lu}/u.test(password) && // una mayúscula (incluye Ñ y tildes)
  /\p{Nd}/u.test(password) && // un número
  /[^\p{L}\p{N}\s]/u.test(password) // un símbolo: algo que no sea letra, número ni espacio
