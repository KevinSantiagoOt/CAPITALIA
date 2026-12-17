import { useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from "react-native";
import { useLocalSearchParams, router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Pantalla from "@/components/pantalla";
import { api } from "@/services/api";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { ANCHO_FORM, ANCHO_LISTA, columna } from "@/theme/ancho";
import Columnas from "@/components/columnas";
import { numerosMontos } from "@/theme/fuentes";
import { useMontos } from "@/theme/montos";
import { estadoVencimiento, estadoPlazo, diasHasta, aTextoFecha } from "@/utils/fechas";
import Letras, { Documento } from "@/components/letras";
import FechaPago from "@/components/fecha-pago";
import AbonoForm from "@/components/abono-form";
import { desdeTextoFecha } from "@/components/prestamo-form";
import { reprogramarRecordatorios } from "@/services/notificaciones";

type Cuota = {
  id: string;
  montoInteres: string;
  fechaVencimiento: string;
  pagado: boolean;
  fechaPago: string | null;
};

type PrestamoDetalle = {
  id: string;
  montoCapital: string;
  tasaInteres: string;
  fechaInicio: string;
  estado: string;
  fechaFinPlazo: string | null;
  capitalDevuelto: string | null; // fecha en que devolvió el capital
  deudor: {
    nombre: string;
  };
  cuotas: Cuota[];
  documentos: Documento[];
  abonos?: Abono[]; // préstamos sin interés: del más reciente al más viejo
};

type Abono = { id: string; monto: string; fecha: string };

export default function DetallePrestamoScreen() {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  // Lo que se ve en pantalla respeta el ojito de Inicio; las confirmaciones usan el monto real (formatearMonto)
  const { formatearMonto: verMonto } = useMontos();

  const { id } = useLocalSearchParams<{ id: string }>();
  const [prestamo, setPrestamo] = useState<PrestamoDetalle | null>(null);
  const [loading, setLoading] = useState(true);
  const [actualizandoCuota, setActualizandoCuota] = useState<string | null>(null);
  // Cuota a la que se le está eligiendo "Otra fecha" de pago (abre el calendario)
  const [cuotaOtraFecha, setCuotaOtraFecha] = useState<Cuota | null>(null);
  // Préstamos sin interés: hoja para registrar un abono
  const [abonoAbierto, setAbonoAbierto] = useState(false);

  const cargarPrestamo = useCallback(async () => {
    try {
      const data = await api<PrestamoDetalle>(`/api/prestamos/${id}`);
      setPrestamo(data);
    } catch (error) {
      console.log("Error cargando préstamo:", error);
      Alert.alert("Error", "No se pudo cargar el préstamo");
    } finally {
      setLoading(false);
    }
  }, [id]);

  // Recarga cada vez que vuelves a esta pantalla (ej. después de editar)
  useFocusEffect(
    useCallback(() => {
      cargarPrestamo();
    }, [cargarPrestamo])
  );

  // Marca o desmarca una cuota. Al marcarla se envía el día en que pagó ("AAAA-MM-DD");
  // al desmarcarla el backend borra la fecha de pago
  const cambiarPago = async (cuotaId: string, pagado: boolean, fechaPago?: Date) => {
    setActualizandoCuota(cuotaId);
    try {
      const body = pagado ? { pagado, fechaPago: aTextoFecha(fechaPago ?? new Date()) } : { pagado };
      await api(`/api/cuotas/${cuotaId}`, { method: "PUT", body });
      await cargarPrestamo();
      reprogramarRecordatorios(); // lo pagado deja de avisar
    } catch (error) {
      Alert.alert("Error", pagado ? "No se pudo marcar la cuota como pagada" : "No se pudo desmarcar la cuota");
    } finally {
      setActualizandoCuota(null);
    }
  };

  // MARCAR PAGADA: pregunta el día del pago, porque Wilfer puede anotarlo días después
  // (o registrar un préstamo viejo con cuotas que ya cobró)
  const marcar = (cuota: Cuota) => {
    Alert.alert(
      "¿Cuándo pagó?",
      `Cuota de ${formatearMonto(cuota.montoInteres)} del ${formatearFecha(cuota.fechaVencimiento)}`,
      [
        { text: "Hoy", onPress: () => cambiarPago(cuota.id, true) },
        { text: "Otra fecha", onPress: () => setCuotaOtraFecha(cuota) },
        { text: "Cancelar", style: "cancel" },
      ]
    );
  };

  // Para corregir un "Marcar pagada" tocado por error
  const desmarcar = (cuota: Cuota) => {
    Alert.alert(
      "Desmarcar cuota",
      `¿La cuota de ${formatearMonto(cuota.montoInteres)} del ${formatearFecha(cuota.fechaVencimiento)} no estaba pagada? Volverá a quedar pendiente.`,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Desmarcar", style: "destructive", onPress: () => cambiarPago(cuota.id, false) },
      ]
    );
  };

  // CERRAR: el deudor devolvió el capital
  const cerrar = () => {
    if (!prestamo) return;

    // La de hoy cuenta como pendiente (se debe), no como futura (igual que en el backend)
    const vencidas = prestamo.cuotas.filter((c) => !c.pagado && estadoVencimiento(c.fechaVencimiento) !== "futura");
    const futuras = prestamo.cuotas.filter((c) => !c.pagado && estadoVencimiento(c.fechaVencimiento) === "futura").length;
    const totalVencidas = vencidas.reduce((sum, c) => sum + Number(c.montoInteres), 0);
    // Sin vencidas: "Sus 3 cuotas futuras se eliminarán."
    // Con vencidas: "Su próxima cuota se eliminará." / "Sus próximas cuotas se eliminarán."
    let avisoFuturas = "";
    if (futuras > 0 && vencidas.length === 0) {
      avisoFuturas =
        futuras === 1
          ? "\n\nSu cuota futura se eliminará."
          : `\n\nSus ${futuras} cuotas futuras se eliminarán.`;
    } else if (futuras > 0) {
      avisoFuturas =
        futuras === 1 ? "\n\nSu próxima cuota se eliminará." : "\n\nSus próximas cuotas se eliminarán.";
    }

    const enviar = async (conservarPendientes: boolean) => {
      try {
        const resultado = await api<{ estado: string }>(`/api/prestamos/${prestamo.id}/cerrar`, {
          method: "POST",
          body: { conservarPendientes },
        });
        if (resultado.estado === "pagado") {
          Alert.alert("Préstamo cerrado", "El préstamo quedó pagado.");
        } else {
          Alert.alert(
            "Capital devuelto",
            "El préstamo sigue activo hasta que pague las cuotas pendientes. Al pagar la última se cierra solo."
          );
        }
        await cargarPrestamo();
        reprogramarRecordatorios();
      } catch (error) {
        Alert.alert("Error", error instanceof Error ? error.message : "No se pudo cerrar el préstamo");
      }
    };

    // Sin interés: lo que confirma es que pagó lo que le faltaba (el saldo, descontando abonos)
    if (Number(prestamo.tasaInteres) === 0) {
      const abonado = (prestamo.abonos ?? []).reduce((suma, a) => suma + Number(a.monto), 0);
      const debe = Number(prestamo.montoCapital) - abonado;
      Alert.alert("Pagó todo", `¿Confirmas que ${prestamo.deudor.nombre} te pagó todo lo que debía (${formatearMonto(String(debe))})?`, [
        { text: "Cancelar", style: "cancel" },
        { text: "Sí, pagó todo", onPress: () => enviar(false) },
      ]);
      return;
    }

    // Sin cuotas vencidas: solo confirmar
    if (vencidas.length === 0) {
      Alert.alert(
        "Cerrar préstamo",
        `¿Confirmas que ${prestamo.deudor.nombre} devolvió el capital de ${formatearMonto(prestamo.montoCapital)}?${avisoFuturas}`,
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Cerrar préstamo", onPress: () => enviar(false) },
        ]
      );
      return;
    }

    // Con cuotas vencidas: preguntar si se conservan como deuda o se eliminan
    Alert.alert(
      "Tiene cuotas pendientes",
      `${prestamo.deudor.nombre} tiene ${vencidas.length} cuota${vencidas.length > 1 ? "s" : ""} vencida${vencidas.length > 1 ? "s" : ""} sin pagar por ${formatearMonto(String(totalVencidas))}.\n\n¿Quieres conservarlas como deuda o eliminarlas?${avisoFuturas}`,
      [
        { text: "Conservar como deuda", onPress: () => enviar(true) },
        { text: "Eliminarlas", style: "destructive", onPress: () => enviar(false) },
        { text: "Cancelar", style: "cancel" },
      ]
    );
  };

  // EXTENDER EL PLAZO: corre la fecha fin y se crean las cuotas de los meses nuevos
  const extender = () => {
    if (!prestamo) return;

    const enviar = async (body: { meses?: number; sinFecha?: boolean }) => {
      try {
        await api(`/api/prestamos/${prestamo.id}/extender`, { method: "POST", body });
        Alert.alert("Plazo extendido");
        await cargarPrestamo();
        reprogramarRecordatorios();
      } catch (error) {
        Alert.alert("Error", error instanceof Error ? error.message : "No se pudo extender el plazo");
      }
    };

    Alert.alert("Extender el plazo", "¿Cuánto tiempo más?", [
      { text: "1 mes más", onPress: () => enviar({ meses: 1 }) },
      { text: "3 meses más", onPress: () => enviar({ meses: 3 }) },
      { text: "6 meses más", onPress: () => enviar({ meses: 6 }) },
      { text: "Sin fecha fin", onPress: () => enviar({ sinFecha: true }) },
      { text: "Cancelar", style: "cancel" },
    ]);
  };

  // ELIMINAR: pensado para préstamos registrados por error. Borra también todas sus cuotas
  const eliminar = () => {
    if (!prestamo) return;

    // Solo se mencionan las cuotas si el préstamo tiene (los sin interés no tienen)
    const totalCuotas = prestamo.cuotas.length;
    const pagadas = prestamo.cuotas.filter((c) => c.pagado).length;
    const avisos: string[] = [];
    if (totalCuotas > 0) {
      avisos.push(`Se borrarán sus ${totalCuotas} cuota${totalCuotas > 1 ? "s" : ""}.`);
      if (pagadas > 0) {
        avisos.push(`Ya tiene ${pagadas} cuota${pagadas > 1 ? "s" : ""} pagada${pagadas > 1 ? "s" : ""}: ese registro también se perderá.`);
      }
    }
    const detalle = avisos.length > 0 ? `\n\n${avisos.join(" ")}` : "";

    Alert.alert(
      "Eliminar préstamo",
      `¿Seguro que quieres eliminar el préstamo de ${formatearMonto(prestamo.montoCapital)} a ${prestamo.deudor.nombre}?${detalle}`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              await api(`/api/prestamos/${prestamo.id}`, { method: "DELETE" });
              reprogramarRecordatorios();
              Alert.alert("Préstamo eliminado", totalCuotas === 0 ? "El préstamo fue eliminado." : "El préstamo y sus cuotas fueron eliminados.", [
                { text: "OK", onPress: () => router.back() },
              ]);
            } catch (error) {
              Alert.alert("Error", error instanceof Error ? error.message : "No se pudo eliminar");
            }
          },
        },
      ]
    );
  };

  const formatearMonto = (monto: string) => `$${Number(monto).toLocaleString("es-CO")}`;

  const formatearFecha = (fecha: string) => {
    return new Date(fecha).toLocaleDateString("es-CO", {
      day: "2-digit",
      month: "short",
      timeZone: "UTC", // las fechas vienen sin hora; sin esto se corren un día en Colombia
      year: "numeric",
    });
  };


  if (loading) {
    return (
      <Pantalla>
        <ActivityIndicator size="large" color={colores.texto} style={{ marginTop: 40 }} />
      </Pantalla>
    );
  }

  if (!prestamo) {
    return (
      <Pantalla>
        <View style={styles.encabezado}>
          <TouchableOpacity style={styles.atras} onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color={colores.texto} />
          </TouchableOpacity>
        </View>
        <View style={[styles.contenido, styles.centrado]}>
          <Text style={{ color: colores.texto }}>No se encontró el préstamo</Text>
        </View>
      </Pantalla>
    );
  }

  const plazo = estadoPlazo(prestamo);
  const interesMensual = (Number(prestamo.montoCapital) * Number(prestamo.tasaInteres)) / 100;
  const pagadas = prestamo.cuotas.filter((c) => c.pagado).length;
  // Sin interés (tasa 0): no tiene cuotas; solo queda pendiente hasta que le devuelvan el dinero
  const sinInteres = Number(prestamo.tasaInteres) === 0;
  const pendienteSinInteres = sinInteres && prestamo.estado === "activo" && !prestamo.capitalDevuelto;
  const diasPrestado = -diasHasta(prestamo.fechaInicio);
  const abonos = prestamo.abonos ?? [];
  const totalAbonado = abonos.reduce((suma, a) => suma + Number(a.monto), 0);
  const saldo = Number(prestamo.montoCapital) - totalAbonado;
  const avancePago = Number(prestamo.montoCapital) > 0 ? totalAbonado / Number(prestamo.montoCapital) : 0;

  // En la tablet, el lado derecho son los abonos y las cuotas: si no hay, todo va en una sola columna
  const sinMovimientos = sinInteres && abonos.length === 0 && prestamo.cuotas.length === 0;

  // Borrar un abono registrado por error (si había cerrado el préstamo, el backend lo reabre)
  const eliminarAbono = (abono: Abono) => {
    Alert.alert("Eliminar abono", `¿Eliminar el abono de ${formatearMonto(abono.monto)} del ${formatearFecha(abono.fecha)}?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await api(`/api/abonos/${abono.id}`, { method: "DELETE" });
            await cargarPrestamo();
            reprogramarRecordatorios();
          } catch (error) {
            Alert.alert("Error", error instanceof Error ? error.message : "No se pudo eliminar el abono");
          }
        },
      },
    ]);
  };

  return (
    <Pantalla>
      {/* Flecha para volver y nombre del deudor */}
      <View style={styles.encabezado}>
        <TouchableOpacity style={styles.atras} onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={24} color={colores.texto} />
        </TouchableOpacity>
        <Text style={styles.titulo} numberOfLines={1}>
          {prestamo.deudor.nombre}
        </Text>
      </View>

      <ScrollView style={styles.contenido} contentContainerStyle={[styles.contenidoLista, sinMovimientos && columna(ANCHO_FORM)]}>
        <Columnas separacion={24} una={sinMovimientos}>
          <>
            {/* Tarjeta principal: capital en grande y el interés que deja cada mes */}
            <View style={styles.destacada}>
              <Text style={styles.destacadaLabel}>Capital prestado</Text>
              <Text style={styles.destacadaMonto} numberOfLines={1} adjustsFontSizeToFit>
                {verMonto(prestamo.montoCapital)}
              </Text>
              <Text style={styles.destacadaInteres}>
                {sinInteres
                  ? "Préstamo sin interés"
                  : `${verMonto(String(interesMensual))} de interés al mes (${prestamo.tasaInteres}%)`}
              </Text>
            </View>

            {/* Datos del préstamo */}
            <View style={styles.datos}>
              <View style={styles.dato}>
                <Text style={styles.datoLabel}>Inicio</Text>
                <Text style={styles.datoValor}>{formatearFecha(prestamo.fechaInicio)}</Text>
              </View>
              <View style={styles.dato}>
                <Text style={styles.datoLabel}>Fin del plazo</Text>
                <Text style={styles.datoValor}>
                  {prestamo.fechaFinPlazo ? formatearFecha(prestamo.fechaFinPlazo) : "Sin fecha fin"}
                </Text>
              </View>
            </View>

            {/* Plazo vencido o que termina hoy: hay que decidir qué pasó con el capital */}
            {(plazo === "vencido" || plazo === "hoy") && (
              <View style={[styles.aviso, styles.avisoPlazo]}>
                <Text style={styles.avisoPlazoTitulo}>
                  {plazo === "hoy"
                    ? "El plazo termina hoy."
                    : `El plazo terminó el ${formatearFecha(prestamo.fechaFinPlazo!)}.`}
                </Text>
                <Text style={styles.avisoPlazoTexto}>
                  ¿Qué pasó con el capital de {verMonto(prestamo.montoCapital)}?
                </Text>
                <TouchableOpacity style={styles.botonDevolvio} onPress={cerrar}>
                  <Text style={styles.botonDevolvioTexto}>Devolvió el capital</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.botonExtender} onPress={extender}>
                  <Text style={styles.botonExtenderTexto}>Extender el plazo</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Sin interés: cuánto debe todavía, registrar un abono o marcar que pagó todo
                (el recordatorio de cada 15 días abre esta pantalla) */}
            {pendienteSinInteres && (
              <View style={[styles.aviso, styles.avisoSinInteres]}>
                <Text style={styles.avisoSinInteresTitulo}>
                  Préstamo sin interés desde el {formatearFecha(prestamo.fechaInicio)}
                  {diasPrestado > 0 ? ` (hace ${diasPrestado} día${diasPrestado !== 1 ? "s" : ""})` : ""}
                </Text>
                <Text style={styles.saldoLabel}>Saldo pendiente</Text>
                <Text style={styles.saldoMonto}>{verMonto(String(saldo))}</Text>
                <Text style={styles.saldoDetalle}>
                  de {verMonto(prestamo.montoCapital)}
                  {totalAbonado > 0 ? ` · ya abonó ${verMonto(String(totalAbonado))}` : ""}
                </Text>
                <View style={styles.barraFondo}>
                  <View style={[styles.barraRelleno, { width: `${Math.round(avancePago * 100)}%` }]} />
                </View>
                <View style={styles.botonesAbono}>
                  <TouchableOpacity style={[styles.botonDevolvio, { flex: 1 }]} onPress={() => setAbonoAbierto(true)}>
                    <Text style={styles.botonDevolvioTexto}>Registrar abono</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.botonExtender, { flex: 1, marginTop: 0 }]} onPress={cerrar}>
                    <Text style={styles.botonExtenderTexto}>Pagó todo</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Aviso previo: faltan 30 días o menos */}
            {plazo === "pronto" && (
              <View style={[styles.aviso, styles.avisoPendiente]}>
                <Text style={styles.avisoPendienteTexto}>
                  El plazo termina el {formatearFecha(prestamo.fechaFinPlazo!)} (en {diasHasta(prestamo.fechaFinPlazo!)} día
                  {diasHasta(prestamo.fechaFinPlazo!) !== 1 ? "s" : ""}).
                </Text>
              </View>
            )}

            {/* Estado del cierre */}
            {prestamo.estado !== "activo" && (
              <View style={[styles.aviso, styles.avisoCerrado]}>
                <Text style={styles.avisoCerradoTexto}>
                  Préstamo cerrado
                  {prestamo.capitalDevuelto ? ` · capital devuelto el ${formatearFecha(prestamo.capitalDevuelto)}` : ""}
                </Text>
              </View>
            )}
            {prestamo.estado === "activo" && prestamo.capitalDevuelto && (
              <View style={[styles.aviso, styles.avisoPendiente]}>
                <Text style={styles.avisoPendienteTexto}>
                  Capital devuelto el {formatearFecha(prestamo.capitalDevuelto)}. Sigue activo hasta que pague las cuotas
                  pendientes.
                </Text>
              </View>
            )}

            <View style={styles.acciones}>
              {/* Editar y cerrar solo mientras el préstamo sigue corriendo */}
              {prestamo.estado === "activo" && !prestamo.capitalDevuelto && (
                <>
                  <TouchableOpacity
                    style={styles.botonEditar}
                    onPress={() => router.push({ pathname: "/prestamo/editar", params: { id: prestamo.id } })}
                  >
                    <Text style={styles.botonEditarTexto}>Editar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.botonCerrar} onPress={cerrar}>
                    <Text style={styles.botonCerrarTexto}>Cerrar préstamo</Text>
                  </TouchableOpacity>
                </>
              )}
              <TouchableOpacity style={styles.botonEliminar} onPress={eliminar}>
                <Text style={styles.botonEliminarTexto}>Eliminar</Text>
              </TouchableOpacity>
            </View>

            <Letras prestamoId={prestamo.id} documentos={prestamo.documentos} onCambio={cargarPrestamo} />
          </>

          <>
            {/* Abonos (préstamos sin interés): tocar uno permite eliminarlo si se registró por error */}
            {sinInteres && abonos.length > 0 && (
              <>
                <View style={styles.seccionFila}>
                  <Text style={styles.seccionTitulo}>Abonos</Text>
                  <Text style={styles.seccionDetalle}>
                    {abonos.length} abono{abonos.length !== 1 ? "s" : ""} · {verMonto(String(totalAbonado))}
                  </Text>
                </View>
                {abonos.map((abono) => (
                  <TouchableOpacity key={abono.id} style={styles.cuotaRow} onPress={() => eliminarAbono(abono)}>
                    <View style={[styles.cuotaCirculo, { backgroundColor: colores.exitoSuave }]}>
                      <Ionicons name="cash-outline" size={20} color={colores.exito} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cuotaMonto}>{verMonto(abono.monto)}</Text>
                      <Text style={styles.cuotaFecha}>Abonó el {formatearFecha(abono.fecha)}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </>
            )}

            {/* Un préstamo sin interés no tiene cuotas (salvo las pagadas de cuando sí cobraba) */}
            {(!sinInteres || prestamo.cuotas.length > 0) && (
            <View style={styles.seccionFila}>
              <Text style={styles.seccionTitulo}>Cuotas</Text>
              {prestamo.cuotas.length > 0 && (
                <Text style={styles.seccionDetalle}>
                  {pagadas} de {prestamo.cuotas.length} pagada{prestamo.cuotas.length !== 1 ? "s" : ""}
                </Text>
              )}
            </View>

            )}

            {!sinInteres && prestamo.cuotas.length === 0 && <Text style={styles.vacio}>Sin cuotas registradas</Text>}

            {prestamo.cuotas.map((item) => {
              const estado = estadoVencimiento(item.fechaVencimiento);
              const vencida = !item.pagado && estado === "vencida";
              const venceHoy = !item.pagado && estado === "hoy";
              const cargando = actualizandoCuota === item.id;

              // Círculo según el estado: pagada verde, vencida roja, vence hoy amarilla, futura gris
              const circulo = item.pagado
                ? { icono: "checkmark" as const, color: colores.exito, fondo: colores.exitoSuave }
                : vencida
                  ? { icono: "alert" as const, color: colores.peligro, fondo: colores.peligroSuave }
                  : venceHoy
                    ? { icono: "time-outline" as const, color: colores.aviso, fondo: colores.avisoSuave }
                    : { icono: "calendar-outline" as const, color: colores.neutro, fondo: colores.neutroSuave };

              return (
                <View key={item.id} style={styles.cuotaRow}>
                  <View style={[styles.cuotaCirculo, { backgroundColor: circulo.fondo }]}>
                    <Ionicons name={circulo.icono} size={20} color={circulo.color} />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.cuotaMonto}>{verMonto(item.montoInteres)}</Text>
                    {item.pagado ? (
                      // Pagada: a qué mes corresponde y cuándo se pagó (puede ser antes, si pagó por adelantado)
                      <>
                        <Text style={styles.cuotaFecha}>Vencía el {formatearFecha(item.fechaVencimiento)}</Text>
                        {item.fechaPago && (
                          <Text style={[styles.cuotaFecha, styles.textoPagada]}>
                            Pagada el {formatearFecha(item.fechaPago)}
                          </Text>
                        )}
                      </>
                    ) : (
                      <Text style={[styles.cuotaFecha, vencida && styles.textoVencido, venceHoy && styles.textoHoy]}>
                        {venceHoy
                          ? "Vence hoy"
                          : `${vencida ? "Venció" : "Vence"} el ${formatearFecha(item.fechaVencimiento)}`}
                      </Text>
                    )}
                  </View>

                  {/* A la derecha: "Marcar" si falta pagarla, "Pagada" si ya se pagó (se toca para desmarcar) */}
                  {cargando ? (
                    <ActivityIndicator size="small" color={colores.primarioTexto} />
                  ) : item.pagado ? (
                    <TouchableOpacity onPress={() => desmarcar(item)} hitSlop={10}>
                      <Text style={styles.accionPagada}>Pagada</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity onPress={() => marcar(item)} hitSlop={10}>
                      <Text style={styles.accionMarcar}>Marcar</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </>
        </Columnas>
      </ScrollView>

      {/* Hoja para registrar un abono (préstamos sin interés) */}
      <AbonoForm
        visible={abonoAbierto}
        prestamoId={prestamo.id}
        saldo={saldo}
        fechaInicio={desdeTextoFecha(prestamo.fechaInicio)}
        onCerrar={() => setAbonoAbierto(false)}
        onGuardado={async ({ cerrado }) => {
          setAbonoAbierto(false);
          await cargarPrestamo();
          reprogramarRecordatorios(); // si quedó pagado, deja de recordar
          if (cerrado) Alert.alert("Préstamo pagado", `${prestamo.deudor.nombre} terminó de pagar. El préstamo quedó cerrado.`);
        }}
      />

      {/* Calendario para "Otra fecha" al marcar una cuota como pagada */}
      <FechaPago
        visible={cuotaOtraFecha !== null}
        onCancelar={() => setCuotaOtraFecha(null)}
        onConfirmar={(fecha) => {
          const cuota = cuotaOtraFecha;
          setCuotaOtraFecha(null);
          if (cuota) cambiarPago(cuota.id, true, fecha);
        }}
      />
    </Pantalla>
  );
}

const crearEstilos = (c: Colores) => StyleSheet.create({
  centrado: { justifyContent: "center", alignItems: "center" },

  // ENCABEZADO
  encabezado: {
    ...columna(ANCHO_LISTA),
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 12,
    paddingBottom: 12,
    paddingHorizontal: 56, // espacio para la flecha
    minHeight: 48,
  },
  atras: { position: "absolute", left: 16, top: 10 },
  titulo: { fontSize: 17, fontWeight: "bold", color: c.texto },

  contenido: { flex: 1 },
  contenidoLista: { ...columna(ANCHO_LISTA), padding: 16, paddingBottom: 40 },

  // TARJETA PRINCIPAL, iluminada como la de Inicio
  destacada: {
    backgroundImage: c.luzTarjeta,
    borderWidth: 1,
    borderColor: c.bordeLuz,
    overflow: "hidden",
    borderRadius: 22,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  destacadaLabel: { fontSize: 13, color: c.textoSecundario },
  destacadaMonto: { fontSize: 40, fontWeight: "300", fontVariant: numerosMontos, color: c.texto, marginTop: 4 },
  destacadaInteres: { fontSize: 13, fontWeight: "600", color: c.primarioTexto, marginTop: 6 },

  // DATOS
  datos: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 16 },
  dato: { flexGrow: 1, minWidth: "28%" },
  datoLabel: { fontSize: 12, color: c.textoTenue },
  datoValor: { fontSize: 14, fontWeight: "600", color: c.texto, marginTop: 2 },

  // AVISOS
  aviso: { borderRadius: 12, padding: 12, marginTop: 14 },
  avisoCerrado: { backgroundColor: c.neutroSuave },
  avisoCerradoTexto: { color: c.neutro, fontWeight: "600" },
  avisoPendiente: { backgroundColor: c.avisoSuave },
  avisoPendienteTexto: { color: c.aviso },
  avisoPlazo: { backgroundColor: c.peligroSuave, padding: 14 },
  avisoPlazoTitulo: { color: c.peligro, fontWeight: "bold", fontSize: 15 },
  avisoSinInteres: { backgroundColor: c.primarioSuave, padding: 14 },
  avisoSinInteresTitulo: { color: c.primarioTexto, fontWeight: "600", fontSize: 13 },
  saldoLabel: { color: c.textoSecundario, fontSize: 13, marginTop: 12 },
  saldoMonto: { color: c.texto, fontSize: 28, fontWeight: "bold", fontVariant: numerosMontos, marginTop: 2 },
  saldoDetalle: { color: c.textoSecundario, fontSize: 13, marginTop: 2 },
  barraFondo: { height: 8, borderRadius: 4, backgroundColor: c.separador, marginTop: 12, overflow: "hidden" },
  barraRelleno: { height: 8, borderRadius: 4, backgroundColor: c.exito },
  botonesAbono: { flexDirection: "row", gap: 10, marginTop: 14 },
  avisoPlazoTexto: { color: c.texto, marginTop: 4, marginBottom: 12 },
  botonDevolvio: { backgroundColor: c.exito, padding: 12, borderRadius: 10, alignItems: "center" },
  botonDevolvioTexto: { color: c.sobreColor, fontWeight: "bold" }, // blanco sobre el verde
  botonExtender: {
    backgroundColor: c.tarjeta,
    borderWidth: 1,
    borderColor: c.primarioTexto,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 8,
  },
  botonExtenderTexto: { color: c.primarioTexto, fontWeight: "bold" },

  // BOTONES
  acciones: { flexDirection: "row", gap: 10, marginTop: 16, marginBottom: 20 },
  botonEditar: { flex: 1, backgroundColor: c.primarioSuave, padding: 12, borderRadius: 12, alignItems: "center" },
  botonEditarTexto: { color: c.primarioTexto, fontWeight: "600" },
  botonCerrar: { flex: 2, backgroundColor: c.exitoSuave, padding: 12, borderRadius: 12, alignItems: "center" },
  botonCerrarTexto: { color: c.exito, fontWeight: "600" },
  botonEliminar: { flex: 1, backgroundColor: c.peligroSuave, padding: 12, borderRadius: 12, alignItems: "center" },
  botonEliminarTexto: { color: c.peligro, fontWeight: "600" },

  // CUOTAS
  seccionFila: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 12,
    marginBottom: 10,
  },
  seccionTitulo: { fontSize: 18, fontWeight: "bold", color: c.texto },
  seccionDetalle: { fontSize: 13, color: c.textoSecundario },
  vacio: { textAlign: "center", color: c.textoTenue, marginTop: 20 },
  cuotaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: c.tarjeta,
    borderWidth: 1,
    borderColor: c.separador,
    padding: 14,
    borderRadius: 16,
    marginBottom: 10,
  },
  cuotaCirculo: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  cuotaMonto: { fontSize: 16, fontWeight: "bold", fontVariant: numerosMontos, color: c.texto },
  cuotaFecha: { fontSize: 13, color: c.textoSecundario, marginTop: 2 },
  textoVencido: { color: c.peligro, fontWeight: "600" },
  textoHoy: { color: c.aviso, fontWeight: "600" },
  textoPagada: { color: c.exito },
  accionMarcar: { fontSize: 15, fontWeight: "bold", color: c.primarioTexto },
  accionPagada: { fontSize: 15, fontWeight: "600", color: c.exito },
});
