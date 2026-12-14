// SALDO DE UN PRESTAMO SIN INTERES: lo que todavía debe = monto - suma de abonos
// (los préstamos con interés no tienen abonos: su saldo es el capital)
type ConAbonos = { montoCapital: string; abonos?: { monto: string }[] };

export const totalAbonado = (prestamo: ConAbonos) =>
  (prestamo.abonos ?? []).reduce((suma, a) => suma + Number(a.monto), 0);

export const saldoPendiente = (prestamo: ConAbonos) => Number(prestamo.montoCapital) - totalAbonado(prestamo);
