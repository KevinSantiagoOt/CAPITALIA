import { useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
} from "react-native";
import * as SecureStore from "expo-secure-store";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/services/api";
import { estadoPlazo, estadoVencimiento } from "@/utils/fechas";
import { iniciales } from "@/utils/texto";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { useBarraClara } from "@/theme/barra-estado";
import { numerosMontos } from "@/theme/fuentes";
import { luzFondo, luzTarjeta } from "@/theme/luz";
import { saldoPendiente } from "@/utils/abonos";
import { Bloque } from "@/components/esqueleto";
import NumeroAnimado from "@/components/numero-animado";
import Tocable from "@/components/tocable";
import Vacio from "@/components/vacio";
import { reprogramarRecordatorios, pedirPermiso, notificacionesActivadas } from "@/services/notificaciones";

type Cuota = {
  id: string;
  montoInteres: string;
  fechaVencimiento: string;
  prestamoId: string;
  prestamo?: { deudor?: { nombre: string } };
};

type PrestamoActivo = {
  id: string;
  montoCapital: string;
  tasaInteres: string;
  fechaInicio: string;
  estado: string;
  fechaFinPlazo: string | null;
  capitalDevuelto: string | null;
  deudor?: { nombre: string };
  abonos?: { monto: string }[]; // préstamos sin interés
};

const PROXIMAS_VISIBLES = 4; // las demás están en "Ver todas"

// INICIO: fondo casi negro con una luz verde (theme/luz.ts) y un solo protagonista, los intereses del mes.
//  - Modo oscuro: la luz y las tarjetas translúcidas ocupan toda la pantalla
//  - Modo claro: la luz va solo en la parte de arriba; abajo, la hoja blanca de las demás pantallas
export default function HomeScreen() {
  const { colores, esOscuro } = useTema();
  useBarraClara();
  const styles = useMemo(() => crearEstilos(colores, esOscuro), [colores, esOscuro]);

  const [userName, setUserName] = useState("");
  const [vencidas, setVencidas] = useState<Cuota[]>([]);
  const [proximas, setProximas] = useState<Cuota[]>([]);
  const [activos, setActivos] = useState<PrestamoActivo[]>([]);
  const [cobradoMes, setCobradoMes] = useState(0);
  const [esperadoMes, setEsperadoMes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [cargado, setCargado] = useState(false); // ya llegaron los datos al menos una vez
  const [refreshing, setRefreshing] = useState(false);

  // Buenos días hasta las 12, buenas tardes hasta las 7 p. m., buenas noches después
  const saludoSegunHora = () => {
    const hora = new Date().getHours();
    if (hora < 12) return "Buenos días";
    if (hora < 19) return "Buenas tardes";
    return "Buenas noches";
  };

  const obtenerMesActual = () => {
  const meses = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
  ];
  return meses[new Date().getMonth()];
};

  const cargarDatos = useCallback(async () => {
    try {
      const userId = await SecureStore.getItemAsync("userId");
      const name = await SecureStore.getItemAsync("userName");
      if (name) setUserName(name);

      const [dataVencidas, dataProximas, dataActivos, dataCobrado] = await Promise.all([
        api<Cuota[]>(`/api/cuotas/prestamo/${userId}/vencidas`),
        api<Cuota[]>(`/api/cuotas/prestamo/${userId}/vencenpronto`),
        api<PrestamoActivo[]>(`/api/prestamosactivos/usuario/${userId}`),
        api<{ total: string; esperado: string }>(`/api/cuotas/prestamo/${userId}/cobradasmes`),
      ]);

      setVencidas(dataVencidas);
      setProximas(dataProximas);
      setActivos(dataActivos);
      setCobradoMes(Number(dataCobrado.total));
      setEsperadoMes(Number(dataCobrado.esperado));
      setCargado(true);

      // Recordatorios de cuotas y plazos: la primera vez pide el permiso; luego los reprograma
      // con los préstamos que ya se cargaron (sin otra petición). No se espera: el aviso del
      // permiso no debe frenar la pantalla
      (async () => {
        if (await notificacionesActivadas()) await pedirPermiso();
        await reprogramarRecordatorios(dataActivos);
      })();
    } catch (error) {
      console.log("Error cargando dashboard:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Recarga cada vez que vuelves a esta pestaña (ej. después de marcar una cuota como pagada)
  useFocusEffect(
    useCallback(() => {
      cargarDatos();
    }, [cargarDatos])
  );

  const onRefresh = () => {
    setRefreshing(true);
    cargarDatos();
  };

  const formatearMonto = (monto: string | number) => `$${Math.round(Number(monto)).toLocaleString("es-CO")}`;

  // RESUMEN "ASI VAN TUS PRESTAMOS"
  // Si ya devolvió el capital, ese préstamo solo debe cuotas: no cuenta como capital afuera
  const capitalPrestado = activos
    .filter((p) => !p.capitalDevuelto)
    .reduce((sum, p) => sum + saldoPendiente(p), 0); // sin interés: solo lo que falta por abonar
  const plazosVencidos = activos.filter((p) => {
    const plazo = estadoPlazo(p);
    return plazo === "vencido" || plazo === "hoy";
  });
  const totalVencidas = vencidas.reduce((sum, c) => sum + Number(c.montoInteres), 0);
  const totalProximas = proximas.reduce((sum, c) => sum + Number(c.montoInteres), 0);

  const formatearFecha = (fecha: string) => {
    return new Date(fecha).toLocaleDateString("es-CO", {
      day: "2-digit",
      month: "short",
      timeZone: "UTC", // las fechas vienen sin hora; sin esto se corren un día en Colombia
    });
  };

  const plural = (n: number, palabra: string) => `${n} ${palabra}${n !== 1 ? "s" : ""}`;
  const mes = obtenerMesActual().toLowerCase();
  const progreso = esperadoMes > 0 ? Math.min(1, cobradoMes / esperadoMes) : 0;
  const falta = Math.max(0, esperadoMes - cobradoMes);
  const primerNombre = userName.trim().split(/\s+/)[0] ?? "";
  // "Jueves, 17 de diciembre"
  const hoy = new Date().toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });
  const fechaHoy = hoy.charAt(0).toUpperCase() + hoy.slice(1);

  const verCuotas = (tipo: "vencidas" | "por-cobrar") => router.push({ pathname: "/cuotas/[tipo]", params: { tipo } });

  const encabezado = (
    <>
      <Text style={styles.fecha}>{fechaHoy}</Text>
      <Text style={styles.saludo} numberOfLines={1} adjustsFontSizeToFit>
        {saludoSegunHora()}{primerNombre ? `, ${primerNombre}` : ""}
      </Text>
    </>
  );

  // Mientras carga: la misma forma de la pantalla con bloques que "respiran" (esqueleto)
  if (loading) {
    return (
      <View style={styles.container} accessibilityLabel="Cargando">
        <View style={styles.luz} />
        <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
          <View style={styles.arriba}>
            {encabezado}
            <View style={[styles.principal, luzTarjeta]}>
              <Bloque sobreOscuro style={{ height: 14, width: 150 }} />
              <Bloque sobreOscuro style={{ height: 38, width: 210, marginTop: 14, borderRadius: 10 }} />
              <Bloque sobreOscuro style={{ height: 6, marginTop: 20 }} />
              <Bloque sobreOscuro style={{ height: 12, width: 130, marginTop: 14 }} />
            </View>
            <View style={styles.cifras}>
              <Bloque sobreOscuro style={{ flex: 1, height: 70, borderRadius: 16 }} />
              <Bloque sobreOscuro style={{ flex: 1, height: 70, borderRadius: 16 }} />
            </View>
          </View>
          <View style={[styles.abajo, { gap: 10, paddingTop: 28 }]}>
            {[0, 1, 2].map((i) => <Bloque key={i} style={{ height: 66, borderRadius: 16 }} />)}
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // Fila de una cuota o de un plazo: círculo, nombre, detalle y monto
  const fila = (f: {
    id: string;
    nombre: string;
    detalle: string;
    monto: string;
    color?: string; // ámbar o rojo, si es urgente
    onPress: () => void;
  }) => (
    <Tocable key={f.id} style={styles.fila} onPress={f.onPress}>
      <View style={styles.avatar}>
        <Text style={styles.avatarTexto}>{iniciales(f.nombre)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.filaNombre} numberOfLines={1}>{f.nombre}</Text>
        <Text style={[styles.filaDetalle, f.color ? { color: f.color, fontWeight: "600" } : null]}>{f.detalle}</Text>
      </View>
      <Text style={styles.filaMonto}>{formatearMonto(f.monto)}</Text>
    </Tocable>
  );

  const contenido = !cargado ? (
    // Sin internet no se puede decir "no tienes préstamos": se explica y se ofrece reintentar
    <Vacio
      icono="cloud-offline-outline"
      titulo="No pudimos cargar tus préstamos"
      texto="Revisa tu conexión e intenta de nuevo. Tus datos están guardados."
      accion={{ texto: "Reintentar", onPress: () => { setLoading(true); cargarDatos(); } }}
    />
  ) : activos.length === 0 ? (
    <Vacio
      icono="wallet-outline"
      titulo="No tienes préstamos activos"
      texto="Cuando registres uno, aquí verás lo que ya cobraste y lo que viene."
      accion={{ texto: "Nuevo préstamo", onPress: () => router.push("/prestamo/nuevo") }}
    />
  ) : (
    <>
      {/* Lo urgente primero: cuotas que ya pasaron su fecha */}
      {vencidas.length > 0 && (
        <Tocable style={styles.alerta} onPress={() => verCuotas("vencidas")}>
          <Ionicons name="alert-circle" size={24} color={colores.peligro} />
          <View style={{ flex: 1 }}>
            <Text style={styles.filaNombre}>{plural(vencidas.length, "cuota")} {vencidas.length === 1 ? "vencida" : "vencidas"}</Text>
            <Text style={styles.filaDetalle}>Toca para ver quién debe</Text>
          </View>
          <Text style={[styles.filaMonto, { color: colores.peligro }]}>{formatearMonto(totalVencidas)}</Text>
          <Ionicons name="chevron-forward" size={18} color={colores.peligro} />
        </Tocable>
      )}

      {/* Plazos vencidos: el deudor debía devolver el capital y no se ha registrado.
          No se generan más cuotas hasta extender el plazo o cerrar el préstamo */}
      {plazosVencidos.length > 0 && (
        <>
          <Text style={styles.seccionTitulo}>Plazos vencidos</Text>
          <View style={styles.lista}>
            {plazosVencidos.map((p) =>
              fila({
                id: p.id,
                nombre: p.deudor?.nombre ?? "Deudor",
                detalle: estadoPlazo(p) === "hoy" ? "El plazo termina hoy" : `El plazo terminó el ${formatearFecha(p.fechaFinPlazo!)}`,
                monto: p.montoCapital,
                color: colores.peligro,
                onPress: () => router.push(`/prestamo/${p.id}`),
              })
            )}
          </View>
        </>
      )}

      <View style={styles.seccion}>
        <Text style={styles.seccionTitulo}>Próximas cuotas</Text>
        {proximas.length > 0 && (
          <TouchableOpacity onPress={() => verCuotas("por-cobrar")} hitSlop={12}>
            <Text style={styles.verTodas}>Ver todas</Text>
          </TouchableOpacity>
        )}
      </View>
      {proximas.length === 0 ? (
        <Text style={styles.sinCuotas}>No quedan cuotas por cobrar en {mes}.</Text>
      ) : (
        <>
          <Text style={styles.seccionDetalle}>
            {formatearMonto(totalProximas)} en {plural(proximas.length, "cuota")} de {mes}
          </Text>
          <View style={styles.lista}>
            {proximas.slice(0, PROXIMAS_VISIBLES).map((c) => {
              const esHoy = estadoVencimiento(c.fechaVencimiento) === "hoy";
              return fila({
                id: c.id,
                nombre: c.prestamo?.deudor?.nombre ?? "Deudor",
                detalle: esHoy ? "Vence hoy" : `Vence el ${formatearFecha(c.fechaVencimiento)}`,
                monto: c.montoInteres,
                color: esHoy ? colores.aviso : undefined,
                onPress: () => router.push(`/prestamo/${c.prestamoId}`),
              });
            })}
          </View>
        </>
      )}
    </>
  );

  return (
    <View style={styles.container}>
      {/* La luz queda fija detrás: el contenido se desliza por encima */}
      <View style={styles.luz} />
      {/* Modo claro: blanco en la mitad de abajo, para que al estirar la lista no asome el fondo oscuro */}
      {!esOscuro && <View style={styles.fondoInferior} />}
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colores.sobreBanda} />}
        >
          <View style={styles.arriba}>
            {encabezado}

            {/* PROTAGONISTA: de las cuotas que vencen este mes, cuánto ya se cobró */}
            <View style={[styles.principal, luzTarjeta]}>
              <View style={styles.principalArriba}>
                <Text style={styles.principalTitulo}>Intereses de {mes}</Text>
                {esperadoMes > 0 && <Text style={styles.principalPorcentaje}>{Math.round(progreso * 100)} %</Text>}
              </View>
              <NumeroAnimado
                valor={cobradoMes}
                formato={formatearMonto}
                style={styles.principalMonto}
                numberOfLines={1}
                adjustsFontSizeToFit
              />
              <View style={styles.barraFondo}>
                <View style={[styles.barraRelleno, { width: `${progreso * 100}%` }]} />
              </View>
              <Text style={styles.principalDetalle}>
                {esperadoMes === 0
                  ? "Este mes no vencen cuotas"
                  : falta === 0
                    ? "Ya cobraste todo lo de este mes"
                    : `Faltan ${formatearMonto(falta)} de ${formatearMonto(esperadoMes)}`}
              </Text>
            </View>

            <View style={styles.cifras}>
              <View style={styles.cifra}>
                <Text style={styles.cifraTitulo}>Capital prestado</Text>
                <Text style={styles.cifraValor} numberOfLines={1} adjustsFontSizeToFit>{formatearMonto(capitalPrestado)}</Text>
              </View>
              <View style={styles.cifra}>
                <Text style={styles.cifraTitulo}>Préstamos activos</Text>
                <Text style={styles.cifraValor}>{activos.length}</Text>
              </View>
            </View>
          </View>

          <View style={styles.abajo}>{contenido}</View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const crearEstilos = (c: Colores, esOscuro: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.noche },
    luz: { position: "absolute", top: 0, left: 0, right: 0, height: 520, pointerEvents: "none", ...luzFondo },
    fondoInferior: { position: "absolute", left: 0, right: 0, bottom: 0, height: "40%", backgroundColor: c.hoja },

    // ARRIBA (siempre sobre oscuro)
    arriba: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: esOscuro ? 8 : 44 },
    fecha: { fontSize: 14, color: c.sobreBandaTenue },
    saludo: { fontSize: 28, fontWeight: "700", color: c.sobreBanda, marginTop: 4 },

    principal: {
      borderRadius: 22,
      borderWidth: 1,
      borderColor: c.vidrioFuerte,
      padding: 18,
      marginTop: 20,
      overflow: "hidden",
    },
    principalArriba: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    principalTitulo: { fontSize: 15, fontWeight: "600", color: c.sobreBanda },
    principalPorcentaje: { fontSize: 14, fontWeight: "600", fontVariant: numerosMontos, color: c.primario },
    principalMonto: { fontSize: 40, fontWeight: "300", fontVariant: numerosMontos, color: c.sobreBanda, marginTop: 8 },
    principalDetalle: { fontSize: 13, fontVariant: numerosMontos, color: c.primario, marginTop: 12 },
    barraFondo: { height: 6, borderRadius: 3, backgroundColor: c.vidrioBorde, marginTop: 14, overflow: "hidden" },
    barraRelleno: { height: 6, borderRadius: 3, backgroundColor: c.primario },

    cifras: { flexDirection: "row", gap: 10, marginTop: 10 },
    cifra: {
      flex: 1,
      backgroundColor: c.vidrio,
      borderWidth: 1,
      borderColor: c.vidrioBorde,
      borderRadius: 16,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    cifraTitulo: { fontSize: 12, color: c.sobreBandaTenue },
    cifraValor: { fontSize: 19, fontWeight: "600", fontVariant: numerosMontos, color: c.sobreBanda, marginTop: 4 },

    // ABAJO: en claro es la hoja blanca redondeada; en oscuro sigue el mismo fondo con luz
    abajo: {
      flexGrow: 1,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 28,
      ...(esOscuro
        ? null
        : { backgroundColor: c.hoja, borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -20, paddingTop: 24 }),
    },
    alerta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: c.peligroSuave,
      borderRadius: 16,
      padding: 14,
      marginBottom: 20,
    },
    seccion: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
    seccionTitulo: { fontSize: 17, fontWeight: "700", color: c.texto },
    seccionDetalle: { fontSize: 13, fontVariant: numerosMontos, color: c.textoSecundario, marginTop: 2 },
    verTodas: { fontSize: 14, fontWeight: "600", color: c.primarioTexto },
    sinCuotas: { fontSize: 14, color: c.textoSecundario, marginTop: 8 },
    lista: { gap: 10, marginTop: 12, marginBottom: 22 },
    fila: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: c.tarjetaInicio,
      borderWidth: 1,
      borderColor: c.bordeInicio,
      borderRadius: 16,
      padding: 13,
    },
    avatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: c.primarioSuave,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarTexto: { fontSize: 14, fontWeight: "700", color: c.primarioTexto },
    filaNombre: { fontSize: 15, fontWeight: "600", color: c.texto },
    filaDetalle: { fontSize: 13, color: c.textoSecundario, marginTop: 2 },
    filaMonto: { fontSize: 15, fontWeight: "700", fontVariant: numerosMontos, color: c.texto },
  });
