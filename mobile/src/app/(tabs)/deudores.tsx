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
import Filtro from "@/components/filtro";
import Buscador from "@/components/buscador";
import Vacio from "@/components/vacio";
import { EsqueletoLista } from "@/components/esqueleto";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { ANCHO_LISTA, columna, useEsTablet } from "@/theme/ancho";
import { Celda } from "@/components/columnas";
import { iniciales, coincide } from "@/utils/texto";

type PrestamoResumen = {
  id: string;
  estado: string;
};

type Deudor = {
  id: string;
  nombre: string;
  cedula: string;
  prestamos: PrestamoResumen[];
};

export default function DeudoresScreen() {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  const esTablet = useEsTablet();

  const [deudores, setDeudores] = useState<Deudor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  // "todos" = los que no están archivados
  const [vista, setVista] = useState<"todos" | "archivados">("todos");
  const [busqueda, setBusqueda] = useState("");
  const visibles = busqueda
    ? deudores.filter((d) => coincide(d.nombre, busqueda) || d.cedula.includes(busqueda.trim()))
    : deudores;

  const cargarDeudores = useCallback(async () => {
    try {
      const userId = await SecureStore.getItemAsync("userId");
      const query = vista === "archivados" ? "?archivados=true" : "";
      const data = await api<Deudor[]>(`/api/alldeudores/${userId}${query}`);
      setDeudores(data);
    } catch (error) {
      console.log("Error cargando deudores:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [vista]);

  const cambiarVista = (nueva: "todos" | "archivados") => {
    if (nueva === vista) return;
    setLoading(true);
    setVista(nueva);
  };

  // Recarga cada vez que vuelves a esta pestaña (ej. después de crear un deudor)
  useFocusEffect(
    useCallback(() => {
      cargarDeudores();
    }, [cargarDeudores])
  );

  const onRefresh = () => {
    setRefreshing(true);
    cargarDeudores();
  };


  // En la lista solo va el nombre y cuántas deudas tiene; el resto está en el detalle
  const renderDeudor = ({ item }: { item: Deudor }) => {
    // Solo cuentan los préstamos activos: los pagados ya no son deuda
    const deudas = item.prestamos.filter((p) => p.estado === "activo").length;

    return (
      <TouchableOpacity style={styles.card} onPress={() => router.push(`/deudor/${item.cedula}`)}>
        <View style={styles.avatar}>
          <Text style={styles.avatarTexto}>{iniciales(item.nombre)}</Text>
        </View>
        <Text style={styles.nombre} numberOfLines={1}>
          {item.nombre}
        </Text>
        <View style={[styles.badge, deudas === 0 && styles.badgeAlDia]}>
          <Text style={[styles.badgeText, deudas === 0 && styles.badgeTextAlDia]}>
            {deudas === 0 ? "Sin deudas" : `${deudas} deuda${deudas > 1 ? "s" : ""}`}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colores.iconoTenue} />
      </TouchableOpacity>
    );
  };

  return (
    <Pantalla>
      <View style={styles.encabezado}>
        <Text style={styles.titulo}>Deudores</Text>
      </View>

      {/* Selector y lista */}
      <View style={styles.contenido}>
        <Filtro
          opciones={[
            { valor: "todos", texto: "Todos" },
            { valor: "archivados", texto: "Archivados" },
          ]}
          seleccionado={vista}
          onCambio={cambiarVista}
        />

        {deudores.length > 0 && (
          <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Buscar por nombre o cédula" />
        )}

        {loading ? (
          <EsqueletoLista conMonto={false} />
        ) : (
          <FlatList
            key={esTablet ? "dos" : "una"} // FlatList no deja cambiar las columnas sin volver a crearse
            numColumns={esTablet ? 2 : 1}
            data={visibles}
            keyExtractor={(item) => item.id}
            renderItem={(fila) => <Celda>{renderDeudor(fila)}</Celda>}
            contentContainerStyle={[styles.lista, esTablet && styles.listaTablet]}
            keyboardShouldPersistTaps="handled"
            refreshControl={<RefreshControl tintColor={colores.primarioTexto} colors={[colores.sobrePrimario]} refreshing={refreshing} onRefresh={onRefresh} />}
            ListEmptyComponent={
              busqueda ? (
                <Vacio icono="search" titulo="Sin resultados" texto={`Ningún deudor coincide con "${busqueda}".`} />
              ) : vista === "archivados" ? (
                <Vacio icono="archive-outline" titulo="No hay deudores archivados" texto="Archiva a un deudor sin deudas para ocultarlo de la lista sin borrar su historial." />
              ) : (
                <Vacio
                  icono="people-outline"
                  titulo="Todavía no tienes deudores"
                  texto="Registra a las personas a las que les prestas para llevar sus préstamos."
                  accion={{ texto: "Nuevo deudor", onPress: () => router.push("/deudor/nuevo") }}
                />
              )
            }
            ListFooterComponent={
              vista === "todos" && visibles.length > 0 && !busqueda ? (
                <TouchableOpacity style={[styles.botonNuevo, esTablet && { marginHorizontal: 6 }]} onPress={() => router.push("/deudor/nuevo")}>
                  <Ionicons name="add" size={22} color={colores.texto} />
                  <Text style={styles.botonNuevoTexto}>Nuevo deudor</Text>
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
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: c.tarjeta,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.separador,
      padding: 14,
      marginBottom: 10,
    },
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
    badge: { backgroundColor: c.avisoSuave, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    badgeText: { color: c.aviso, fontSize: 12, fontWeight: "600" },
    badgeAlDia: { backgroundColor: c.exitoSuave },
    badgeTextAlDia: { color: c.exito },

    // BOTON PUNTEADO "+ NUEVO DEUDOR"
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
