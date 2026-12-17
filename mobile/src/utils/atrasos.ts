import { diasHasta } from "@/utils/fechas";

// CUANDO INSISTIR POR LAS CUOTAS VENCIDAS (lo usa services/notificaciones.ts)
// Cada 3 días durante el primer mes de atraso y después una vez por semana, hasta que pague.
// Se cuenta desde la cuota más antigua sin pagar de cada deudor: un solo aviso por persona.
const CADA_DIAS = 3;
const PRIMER_MES = 30;
const CADA_SEMANA = 7;

const DIAS_PROGRAMADOS = 30; // se programan los próximos 30 días; al abrir la app se programan más

type Prestamo = {
  id: string;
  deudorId?: string;
  deudor?: { nombre: string };
  cuotas?: { montoInteres: string; fechaVencimiento: string; pagado: boolean | null }[];
};

// "enDias": 0 = hoy, 1 = mañana... Sin prestamoId, el aviso abre la lista de cuotas vencidas
export type AvisoAtraso = { enDias: number; titulo: string; texto: string; prestamoId?: string };

export const tocaAvisar = (diasAtraso: number) =>
  diasAtraso <= 0
    ? false
    : diasAtraso <= PRIMER_MES
      ? diasAtraso % CADA_DIAS === 0
      : (diasAtraso - PRIMER_MES) % CADA_SEMANA === 0;

const formatearMonto = (monto: number) => `$${Math.round(monto).toLocaleString("es-CO")}`;

export const avisosDeAtraso = (prestamos: Prestamo[]): AvisoAtraso[] => {
  // Las cuotas sin pagar de cada deudor, juntando todos sus préstamos
  const deudores = new Map<string, { nombre: string; cuotas: { prestamoId: string; monto: number; vence: number }[] }>();
  for (const p of prestamos) {
    const clave = p.deudorId ?? p.id;
    const deudor = deudores.get(clave) ?? { nombre: p.deudor?.nombre ?? "Un deudor", cuotas: [] };
    for (const c of p.cuotas ?? []) {
      if (!c.pagado) deudor.cuotas.push({ prestamoId: p.id, monto: Number(c.montoInteres), vence: diasHasta(c.fechaVencimiento) });
    }
    deudores.set(clave, deudor);
  }

  const avisos: AvisoAtraso[] = [];
  for (let dia = 0; dia <= DIAS_PROGRAMADOS; dia++) {
    // Cómo va a estar cada deudor ese día si no paga (incluye las cuotas que se venzan de aquí a allá)
    const atrasados = [...deudores.values()]
      .map(({ nombre, cuotas }) => {
        const vencidas = cuotas.filter((c) => c.vence < dia);
        return {
          nombre,
          vencidas,
          total: vencidas.reduce((suma, c) => suma + c.monto, 0),
          dias: dia - Math.min(...vencidas.map((c) => c.vence)),
        };
      })
      .filter((d) => d.vencidas.length > 0);

    const porAvisar = atrasados.filter((d) => tocaAvisar(d.dias));
    if (porAvisar.length === 0) continue;

    // Si coinciden varias personas, un solo aviso con el total de todos los atrasados
    if (porAvisar.length > 1) {
      const total = atrasados.reduce((suma, d) => suma + d.total, 0);
      avisos.push({
        enDias: dia,
        titulo: "Cuotas vencidas",
        texto: `${atrasados.length} personas tienen cuotas vencidas, por ${formatearMonto(total)} en total`,
      });
      continue;
    }

    const [d] = porAvisar;
    const unSoloPrestamo = d.vencidas.every((c) => c.prestamoId === d.vencidas[0].prestamoId);
    avisos.push({
      enDias: dia,
      titulo: d.vencidas.length === 1 ? "Cuota vencida" : "Cuotas vencidas",
      texto:
        d.vencidas.length === 1
          ? `${d.nombre} lleva ${d.dias} días con una cuota vencida de ${formatearMonto(d.total)}`
          : `${d.nombre} debe ${d.vencidas.length} cuotas por ${formatearMonto(d.total)}. La más antigua venció hace ${d.dias} días`,
      prestamoId: unSoloPrestamo ? d.vencidas[0].prestamoId : undefined,
    });
  }
  return avisos;
};
