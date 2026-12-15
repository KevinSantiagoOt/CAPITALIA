// REGLAS DE UNA CONTRASEÑA NUEVA. Son las mismas que exige el servidor (backend/src/lib/password.ts):
// si cambian allá, cambiar aquí. La app las muestra desde el principio y las va marcando mientras se escribe.
// Se revisa letra por letra (sin expresiones \p{...}) para que funcione igual en cualquier celular

// Una letra es lo que cambia entre mayúscula y minúscula (incluye Ñ y tildes)
const esLetra = (ch: string) => ch.toLowerCase() !== ch.toUpperCase();
const esMayuscula = (ch: string) => esLetra(ch) && ch === ch.toUpperCase();
const esNumero = (ch: string) => ch >= "0" && ch <= "9";
const esSimbolo = (ch: string) => !esLetra(ch) && !esNumero(ch) && ch.trim() !== "";

export const REGLAS_PASSWORD: { texto: string; cumple: (p: string) => boolean }[] = [
  { texto: "Mínimo 8 caracteres", cumple: (p) => p.length >= 8 },
  { texto: "Una letra mayúscula", cumple: (p) => [...p].some(esMayuscula) },
  { texto: "Un número", cumple: (p) => [...p].some(esNumero) },
  { texto: "Un símbolo, como . * # !", cumple: (p) => [...p].some(esSimbolo) },
];

export const passwordSegura = (p: string) => REGLAS_PASSWORD.every((r) => r.cumple(p));
