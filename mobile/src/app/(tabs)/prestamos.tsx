import { useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import * as SecureStore from "expo-secure-store";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Pantalla from "@/components/pantalla";
import { api } from "@/services/api";
import { estadoVencimiento, estadoPlazo } from "@/utils/fechas";
import Filtro from "@/components/filtro";
import Buscador from "@/components/buscador";
import Vacio from "@/components/vacio";
import { EsqueletoLista } from "@/components/esqueleto";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { ANCHO_LISTA, columna, useEsTablet } from "@/theme/ancho";
import { Celda } from "@/components/columnas";
import { numerosMontos } from "@/theme/fuentes";
import { useMontos } from "@/theme/montos";
import { iniciales, coincide } from "@/utils/texto";
import { totalAbonado, saldoPendiente } from "@/utils/abonos";

type Cuota = {
  id: string;
  montoInteres: string;
  fechaVencimiento: string;
  pagado: boolean;
};

type Prestamo = {
  id: string;
  montoCapital: string;
  tasaInteres: string;
  fechaInicio: string;
  fechaFinPlazo: string | null;
  estado: string;
  capitalDevuelto: string | null;
  deudor: {
    nombre: string;
    telefono: string | null;
  };
  cuotas?: Cuota[];
  abonos?: { monto: string }[]; // préstamos sin interés
};

export default function PrestamosScreen() {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  const esTablet = useEsTablet();

  const [prestamos, setPrestamos] = useState<Prestamo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filtro, setFiltro] = useState<"activos" | "pagados">("activos");
  const [busqueda, setBusqueda] = useState("");
  const visibles = busqueda ? prestamos.filter((p) => coincide(p.deudor.nombre, busqueda)) : prestamos;

  const cargarPrestamos = useCallback(async () => {
    try {
      const userId = await SecureStore.getItemAsync("userId");

      const endpoint =
        filtro === "activos"
          ? `/api/prestamosactivos/usuario/${userId}`
          : `/api/prestamos/usuario/${userId}`;

      const data = await api<Prestamo[]>(endpoint);
      // "Pagados": solo los que ya se cerraron
      setPrestamos(filtro === "activos" ? data : data.filter((p) => p.estado !== "activo"));
    } catch (error) {
      console.log("Error cargando préstamos:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filtro]);

  // Recarga cada vez que vuelves a esta pestaña (ej. después de crear un préstamo)
  useFocusEffect(
    useCallback(() => {
      cargarPrestamos();
    }, [cargarPrestamos])
  );

  const cambiarFiltro = (nuevo: "activos" | "pagados") => {
    if (nuevo === filtro) return;
    setLoading(true);
    setFiltro(nuevo);
  };

  const onRefresh = () => {
    setRefreshing(true);
    cargarPrestamos();
  };

  const contarCuotasVencidas = (cuotas: Cuota[] | undefined) => {
    if (!cuotas || cuotas.length === 0) return 0;
    return cuotas.filter((c) => !c.pagado && estadoVencimiento(c.fechaVencimiento) === "vencida").length;
  };

  const { formatearMonto } = useMontos(); // respeta el ojito de Inicio

  const formatearFecha = (fecha: string) =>
    new Date(fecha).toLocaleDateString("es-CO", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC", // las fechas vienen sin hora; sin esto se corren un día en Colombia
    });

  const renderPrestamo = ({ item }: { item: Prestamo }) => {
    const activo = item.estado === "activo";
    const vencidas = contarCuotasVencidas(item.cuotas);
    const interesMensual = (Number(item.montoCapital) * Number(item.tasaInteres)) / 100;
    const sinInteres = Number(item.tasaInteres) === 0;

    const plazo = estadoPlazo(item);

    // Etiqueta: cerrado (gris), plazo vencido o que termina hoy (rojo), con cuotas vencidas (rojo),
    // sin interés (menta lleno) o al día (verde)
    let etiqueta = sinInteres
      ? { texto: "Sin interés", fondo: styles.badgeSinInteres, color: styles.badgeTextSinInteres }
      : { texto: "Al día", fondo: styles.badgeAlDia, color: styles.badgeTextAlDia };
    if (!activo) {
      const estado = item.estado.charAt(0).toUpperCase() + item.estado.slice(1); // "pagado" -> "Pagado"
      etiqueta = { texto: estado, fondo: styles.badgeCerrado, color: styles.badgeTextCerrado };
    } else if (plazo === "vencido" || plazo === "hoy") {
      etiqueta = {
        texto: plazo === "vencido" ? "Plazo vencido" : "Plazo termina hoy",
        fondo: styles.badgeVencida,
        color: styles.badgeTextVencida,
      };
    } else if (vencidas > 0) {
      etiqueta = {
        texto: `${vencidas} vencida${vencidas > 1 ? "s" : ""}`,
        fondo: styles.badgeVencida,
        color: styles.badgeTextVencida,
      };
    }

    return (
      <TouchableOpacity style={styles.card} onPress={() => router.push(`/prestamo/${item.id}`)}>
        <View style={styles.cardHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarTexto}>{iniciales(item.deudor.nombre)}</Text>
          </View>
          <Text style={styles.nombre} numberOfLines={1}>
            {item.deudor.nombre}
          </Text>
          <View style={[styles.badge, etiqueta.fondo]}>
            <Text style={[styles.badgeText, etiqueta.color]}>{etiqueta.texto}</Text>
          </View>
        </View>

        <Text style={styles.total}>{formatearMonto(Number(item.montoCapital))}</Text>
        {item.capitalDevuelto ? (
          <Text style={styles.devuelto}>
            Capital devuelto el {formatearFecha(item.capitalDevuelto)}
            {activo ? " · debe cuotas pendientes" : ""}
          </Text>
        ) : sinInteres ? (
          <Text style={styles.detalle}>
            {totalAbonado(item) > 0
              ? `Sin interés · debe ${formatearMonto(saldoPendiente(item))} de ${formatearMonto(Number(item.montoCapital))}`
              : "Préstamo sin interés"}
          </Text>
        ) : (
          <Text style={styles.detalle}>
            Interés {item.tasaInteres}% · {formatearMonto(interesMensual)} al mes
          </Text>
        )}

        <Text style={styles.plazoTexto}>
          Desde {formatearFecha(item.fechaInicio)}
          {item.fechaFinPlazo ? ` hasta ${formatearFecha(item.fechaFinPlazo)}` : " · Sin fecha fin"}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <Pantalla>
      <View style={styles.encabezado}>
        <Text style={styles.titulo}>Préstamos</Text>
      </View>

      {/* Selector y lista */}
      <View style={styles.contenido}>
        <Filtro
          opciones={[
            { valor: "activos", texto: "Activos" },
            { valor: "pagados", texto: "Pagados" },
          ]}
          seleccionado={filtro}
          onCambio={cambiarFiltro}
        />

        {prestamos.length > 0 && (
          <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Buscar por nombre del deudor" />
        )}

        {loading ? (
          <EsqueletoLista />
        ) : (
          <FlatList
            key={esTablet ? "dos" : "una"} // FlatList no deja cambiar las columnas sin volver a crearse
            numColumns={esTablet ? 2 : 1}
            data={visibles}
            keyExtractor={(item) => item.id}
            renderItem={(fila) => <Celda>{renderPrestamo(fila)}</Celda>}
            contentContainerStyle={[styles.lista, esTablet && styles.listaTablet]}
            keyboardShouldPersistTaps="handled"
            refreshControl={<RefreshControl tintColor={colores.primarioTexto} colors={[colores.sobrePrimario]} refreshing={refreshing} onRefresh={onRefresh} />}
            ListEmptyComponent={
              busqueda ? (
                <Vacio icono="search" titulo="Sin resultados" texto={`Ningún préstamo de un deudor que coincida con "${busqueda}".`} />
              ) : filtro === "activos" ? (
                <Vacio
                  icono="cash-outline"
                  titulo="No tienes préstamos activos"
                  texto="Registra un préstamo para llevar sus cuotas, abonos y recordatorios."
                  accion={{ texto: "Nuevo préstamo", onPress: () => router.push("/prestamo/nuevo") }}
                />
              ) : (
                <Vacio icono="checkmark-done-outline" titulo="Todavía no hay préstamos pagados" texto="Aquí aparecen los préstamos que ya te devolvieron." />
              )
            }
            ListFooterComponent={
              filtro === "activos" && visibles.length > 0 && !busqueda ? (
                <TouchableOpacity style={[styles.botonNuevo, esTablet && { marginHorizontal: 6 }]} onPress={() => router.push("/prestamo/nuevo")}>
                  <Ionicons name="add" size={22} color={colores.texto} />
                  <Text style={styles.botonNuevoTexto}>Nuevo préstamo</Text>
                </TouchableOpacity>
              ) : undefined
            }
          />
        )}
      </View>
    </Pantalla>
  );
}

const crearEstilos = (c: Colores) =>
  StyleSheet.create({
    encabezado: { ...columna(ANCHO_LISTA), paddingHorizontal: 16, paddingTop: 14 },
    titulo: { fontSize: 28, fontWeight: "700", color: c.texto },

    contenido: { flex: 1 },
    lista: { ...columna(ANCHO_LISTA), padding: 16, paddingBottom: 32 },
    listaTablet: { paddingHorizontal: 10 }, // cada tarjeta ya trae 6 a los lados

    card: {
      backgroundColor: c.tarjeta,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.separador,
      padding: 16,
      marginBottom: 12,
    },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
    avatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: c.primarioSuave,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarTexto: { fontSize: 14, fontWeight: "bold", color: c.primarioTexto },
    nombre: { flex: 1, fontSize: 16, fontWeight: "bold", color: c.texto },
    badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    badgeText: { fontSize: 12, fontWeight: "600" },
    badgeAlDia: { backgroundColor: c.exitoSuave },
    badgeTextAlDia: { color: c.exito },
    // Menta lleno, para distinguirla de "Al día", que es verde suave
    badgeSinInteres: { backgroundColor: c.primario },
    badgeTextSinInteres: { color: c.sobrePrimario },
    badgeVencida: { backgroundColor: c.peligroSuave },
    badgeTextVencida: { color: c.peligro },
    badgeCerrado: { backgroundColor: c.neutroSuave },
    badgeTextCerrado: { color: c.neutro },

    total: { fontSize: 20, fontWeight: "bold", fontVariant: numerosMontos, color: c.texto, marginTop: 12 },
    detalle: { color: c.textoSecundario, fontSize: 13, marginTop: 2 },
    devuelto: { color: c.aviso, fontSize: 13, marginTop: 2 },

    plazoTexto: { fontSize: 12, color: c.textoTenue, marginTop: 8 },

    // BOTON PUNTEADO "+ NUEVO PRESTAMO"
    botonNuevo: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: c.borde,
      borderRadius: 16,
      paddingVertical: 18,
      marginTop: 4,
    },
    botonNuevoTexto: { fontSize: 15, fontWeight: "600", color: c.texto },

  });
