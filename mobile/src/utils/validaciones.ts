// REGLAS DE LOS FORMULARIOS DE DEUDOR Y PRESTAMO, para avisar debajo de cada campo mientras se escribe.
// Son las mismas del servidor (backend: debtorController.ts y loanController.ts): si cambian allá, cambiar aquí.
// Cada función devuelve el texto del problema, o "" si está bien.
//  - error...: no deja guardar (rojo)
//  - duda...: solo pide revisar, sí deja guardar (ámbar)

import { mismoNombre } from "@/utils/texto";

// ---------- DEUDOR ----------
export const LARGOS_DEUDOR = { nombre: 100, cedula: 20, telefono: 20, direccion: 255 };

export const errorNombre = (nombre: string) => (nombre.trim() ? "" : "Escribe el nombre");
export const errorCedula = (cedula: string) => (cedula.trim() ? "" : "Escribe la cédula");

// No bloquea: puede ser un documento extranjero
export const dudaCedula = (cedula: string) => {
  const largo = cedula.trim().length;
  return largo > 0 && (largo < 6 || largo > 10) ? "Las cédulas suelen tener entre 6 y 10 números. Revisa que esté bien." : "";
};

// En Colombia celulares y fijos tienen 10 números; con + adelante es de otro país y no se revisa
export const dudaTelefono = (telefono: string) => {
  if (!telefono.trim() || telefono.trim().startsWith("+")) return "";
  const numeros = telefono.replace(/\D/g, "").length;
  return numeros === 10 ? "" : `Los teléfonos tienen 10 números y este tiene ${numeros}. Revisa que esté bien.`;
};

// REPETIDOS: se comparan con los demás deudores (también los archivados). No bloquean, porque dos
// personas pueden llamarse igual o compartir teléfono; la que no se repite es la cédula
export type DeudorExistente = { id: string; nombre: string; cedula: string; telefono: string | null; archivado?: boolean };

const quien = (d: DeudorExistente) => d.nombre + (d.archivado ? " (archivado)" : "");

export const dudaNombreRepetido = (nombre: string, otros: DeudorExistente[]) => {
  const igual = nombre.trim() ? otros.find((d) => mismoNombre(d.nombre, nombre)) : undefined;
  return igual
    ? `Ya tienes a ${quien(igual)}, con cédula ${igual.cedula}. Si es otra persona, agrega algo para distinguirlo, como un segundo apellido o un apodo.`
    : "";
};

// Solo los números y sin el 57 de Colombia: "+57 300 123 4567" es el mismo que "3001234567"
const soloTelefono = (telefono: string) => {
  const numeros = telefono.replace(/\D/g, "");
  return numeros.length === 12 && numeros.startsWith("57") ? numeros.slice(2) : numeros;
};

export const dudaTelefonoRepetido = (telefono: string, otros: DeudorExistente[]) => {
  const numero = soloTelefono(telefono);
  if (numero.length < 7) return ""; // todavía lo está escribiendo
  const igual = otros.find((d) => d.telefono && soloTelefono(d.telefono) === numero);
  return igual ? `Este teléfono ya lo tiene ${quien(igual)}. Revisa que esté bien.` : "";
};

// ---------- PRESTAMO ----------
const MONTO_MAXIMO = 9_999_999_999;
const TASA_MAXIMA = 100; // % mensual
const ANIOS_ATRAS = 20;
const ANIOS_PLAZO = 10;

export const errorMonto = (monto: string) => {
  if (!(Number(monto) > 0)) return "Escribe el monto del préstamo";
  return Number(monto) > MONTO_MAXIMO ? "El monto es demasiado grande. Revisa los ceros." : "";
};

export const errorTasa = (tasa: string) => {
  if (!tasa.trim()) return "Escribe la tasa de interés mensual";
  const numero = Number(tasa.replace(",", "."));
  if (isNaN(numero)) return "Escribe un solo número, por ejemplo 4,5";
  if (numero <= 0) return 'Debe ser mayor a cero. Si no cobras interés, apaga "Cobra interés".';
  return numero > TASA_MAXIMA ? `No puede pasar del ${TASA_MAXIMA} % mensual` : "";
};

// Las fechas se comparan sin la hora
const dia = (fecha: Date) => new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()).getTime();
const masAnios = (fecha: Date, anios: number) =>
  new Date(fecha.getFullYear() + anios, fecha.getMonth(), fecha.getDate()).getTime();

export const errorFechaInicio = (inicio: Date, hoy = new Date()) =>
  dia(inicio) < masAnios(hoy, -ANIOS_ATRAS) || dia(inicio) > masAnios(hoy, 1)
    ? `Debe estar entre hace ${ANIOS_ATRAS} años y dentro de un año`
    : "";

export const errorFechaFin = (inicio: Date, fin: Date) => {
  if (dia(fin) <= dia(inicio)) return "Debe ser después de la fecha de inicio";
  return dia(fin) > masAnios(inicio, ANIOS_PLAZO) ? `El plazo no puede pasar de ${ANIOS_PLAZO} años` : "";
};
