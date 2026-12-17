import { useState, useCallback, useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView, Linking } from "react-native";
import { router, useFocusEffect } from "expo-router";
import Pantalla from "@/components/pantalla";
import { Ionicons } from "@expo/vector-icons";
import { api, cerrarSesion } from "@/services/api";
import { useTema, Preferencia } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { ANCHO_LISTA, columna } from "@/theme/ancho";
import Columnas from "@/components/columnas";
import { iniciales } from "@/utils/texto";

type Perfil = { id: string; nombre: string; email: string };

const OPCIONES_TEMA: { valor: Preferencia; texto: string }[] = [
  { valor: "sistema", texto: "Automático" },
  { valor: "claro", texto: "Claro" },
  { valor: "oscuro", texto: "Oscuro" },
];

export default function AjustesScreen() {
  const { colores, preferencia, cambiarPreferencia } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  const [perfil, setPerfil] = useState<Perfil | null>(null);

  // Recarga al volver (ej. después de editar el perfil)
  useFocusEffect(
    useCallback(() => {
      api<Perfil>("/api/perfil")
        .then(setPerfil)
        .catch((error) => console.log("Error cargando perfil:", error));
    }, [])
  );

  const confirmarCierre = () => {
    Alert.alert("Cerrar sesión", "¿Seguro que quieres cerrar sesión?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Cerrar sesión", style: "destructive", onPress: cerrarSesion },
    ]);
  };

  return (
    <Pantalla>
      <View style={styles.encabezado}>
        <Text style={styles.titulo}>Ajustes</Text>
      </View>

      <ScrollView style={styles.contenido} contentContainerStyle={styles.contenidoLista}>
        <Columnas separacion={24}>
          <>
            {/* CUENTA: tocar el perfil abre "Mi perfil" */}
            <Text style={styles.seccion}>Cuenta</Text>
            <View style={styles.grupo}>
              <TouchableOpacity style={styles.perfil} onPress={() => router.push("/cuenta/perfil")}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarTexto}>{perfil ? iniciales(perfil.nombre) : ""}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.nombre} numberOfLines={1}>
                    {perfil?.nombre ?? ""}
                  </Text>
                  <Text style={styles.email} numberOfLines={1}>
                    {perfil?.email ?? ""}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colores.iconoTenue} />
              </TouchableOpacity>
            </View>

            {/* PREFERENCIAS: el cambio se aplica al instante y queda guardado en el celular */}
            <Text style={styles.seccion}>Preferencias</Text>
            <View style={styles.grupo}>
              <View style={styles.fila}>
                <Ionicons name="moon" size={18} color={colores.texto} style={styles.filaIcono} />
                <Text style={styles.filaTexto}>Apariencia</Text>
              </View>
              <View style={styles.apariencia}>
                {OPCIONES_TEMA.map((opcion) => {
                  const activa = opcion.valor === preferencia;
                  return (
                    <TouchableOpacity
                      key={opcion.valor}
                      style={[styles.opcionTema, activa && styles.opcionTemaActiva]}
                      onPress={() => cambiarPreferencia(opcion.valor)}
                    >
                      <Text style={[styles.opcionTemaTexto, activa && styles.opcionTemaTextoActiva]}>
                        {opcion.texto}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
            <Text style={styles.ayuda}>Automático usa el mismo modo que tu celular.</Text>

            {/* NOTIFICACIONES: el interruptor de los recordatorios y la explicación están adentro */}
            <View style={styles.grupo}>
              <TouchableOpacity style={styles.fila} onPress={() => router.push("/cuenta/notificaciones")}>
                <Ionicons name="notifications" size={18} color={colores.texto} style={styles.filaIcono} />
                <Text style={styles.filaTexto}>Notificaciones</Text>
                <Ionicons name="chevron-forward" size={18} color={colores.iconoTenue} />
              </TouchableOpacity>
            </View>
          </>

          <>
            {/* SEGURIDAD */}
            <Text style={styles.seccion}>Seguridad</Text>
            <View style={styles.grupo}>
              <TouchableOpacity style={styles.fila} onPress={() => router.push("/cuenta/contrasena")}>
                <Ionicons name="lock-closed" size={18} color={colores.texto} style={styles.filaIcono} />
                <Text style={styles.filaTexto}>Contraseña</Text>
                <Ionicons name="chevron-forward" size={18} color={colores.iconoTenue} />
              </TouchableOpacity>
              <View style={styles.separadorFila} />
              <TouchableOpacity style={styles.fila} onPress={() => router.push("/cuenta/eliminar")}>
                <Ionicons name="trash-outline" size={18} color={colores.peligro} style={styles.filaIcono} />
                <Text style={[styles.filaTexto, styles.cerrarSesionTexto]}>Eliminar mi cuenta</Text>
                <Ionicons name="chevron-forward" size={18} color={colores.iconoTenue} />
              </TouchableOpacity>
            </View>

            {/* INFORMACIÓN: la política está en la página web (la Play Store pide poder verla desde la app) */}
            <Text style={styles.seccion}>Información</Text>
            <View style={styles.grupo}>
              <TouchableOpacity style={styles.fila} onPress={() => router.push({ pathname: "/bienvenida", params: { desde: "ajustes" } })}>
                <Ionicons name="help-circle-outline" size={18} color={colores.texto} style={styles.filaIcono} />
                <Text style={styles.filaTexto}>Cómo funciona</Text>
                <Ionicons name="chevron-forward" size={18} color={colores.iconoTenue} />
              </TouchableOpacity>
              <View style={styles.separadorFila} />
              <TouchableOpacity style={styles.fila} onPress={() => Linking.openURL("https://capitaliaapp.com/privacidad")}>
                <Ionicons name="shield-checkmark-outline" size={18} color={colores.texto} style={styles.filaIcono} />
                <Text style={styles.filaTexto}>Política de privacidad</Text>
                <Ionicons name="open-outline" size={18} color={colores.iconoTenue} />
              </TouchableOpacity>
              <View style={styles.separadorFila} />
              <TouchableOpacity style={styles.fila} onPress={() => Linking.openURL("https://capitaliaapp.com/terminos")}>
                <Ionicons name="document-text-outline" size={18} color={colores.texto} style={styles.filaIcono} />
                <Text style={styles.filaTexto}>Términos de uso</Text>
                <Ionicons name="open-outline" size={18} color={colores.iconoTenue} />
              </TouchableOpacity>
              <View style={styles.separadorFila} />
              <TouchableOpacity style={styles.fila} onPress={() => Linking.openURL("mailto:soporte@capitaliaapp.com")}>
                <Ionicons name="mail-outline" size={18} color={colores.texto} style={styles.filaIcono} />
                <Text style={styles.filaTexto}>Escribir a soporte</Text>
                <Ionicons name="open-outline" size={18} color={colores.iconoTenue} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={[styles.grupo, styles.fila, styles.cerrarSesion]} onPress={confirmarCierre}>
              <Ionicons name="log-out-outline" size={20} color={colores.peligro} style={styles.filaIcono} />
              <Text style={[styles.filaTexto, styles.cerrarSesionTexto]}>Cerrar sesión</Text>
            </TouchableOpacity>
          </>
        </Columnas>
      </ScrollView>
    </Pantalla>
  );
}

const crearEstilos = (c: Colores) =>
  StyleSheet.create({
    encabezado: { ...columna(ANCHO_LISTA), paddingHorizontal: 16, paddingTop: 14 },
    titulo: { fontSize: 28, fontWeight: "700", color: c.texto },

    contenido: { flex: 1 },
    contenidoLista: { ...columna(ANCHO_LISTA), padding: 16, paddingTop: 20, paddingBottom: 40 },

    // GRUPOS
    seccion: {
      fontSize: 13,
      fontWeight: "700",
      letterSpacing: 0.5,
      color: c.textoTenue,
      textTransform: "uppercase",
      marginBottom: 8,
      marginTop: 8,
      marginLeft: 4,
    },
    grupo: { backgroundColor: c.tarjeta, borderWidth: 1, borderColor: c.separador, borderRadius: 16, marginBottom: 16, overflow: "hidden" },
    fila: { flexDirection: "row", alignItems: "center", paddingVertical: 16, paddingHorizontal: 16 },
    filaIcono: { width: 30 },
    filaTexto: { flex: 1, fontSize: 16, fontWeight: "600", color: c.texto },
    separadorFila: { height: 1, backgroundColor: c.separador, marginLeft: 46 },

    // PERFIL
    perfil: { flexDirection: "row", alignItems: "center", padding: 14, gap: 14 },
    avatar: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: c.primarioSuave,
      justifyContent: "center",
      alignItems: "center",
    },
    avatarTexto: { color: c.primarioTexto, fontSize: 20, fontWeight: "bold" },
    nombre: { fontSize: 17, fontWeight: "bold", color: c.texto },
    email: { fontSize: 14, color: c.textoSecundario, marginTop: 2 },

    // APARIENCIA
    apariencia: { flexDirection: "row", gap: 4, paddingHorizontal: 12, paddingBottom: 12, marginTop: -4 },
    opcionTema: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center", backgroundColor: c.neutroSuave },
    opcionTemaActiva: { backgroundColor: c.primario },
    opcionTemaTexto: { fontWeight: "600", color: c.textoSecundario },
    opcionTemaTextoActiva: { color: c.sobrePrimario },
    ayuda: { fontSize: 13, color: c.textoTenue, marginLeft: 4, marginTop: -8, marginBottom: 16 },

    // CERRAR SESION
    cerrarSesion: { marginTop: 12 },
    cerrarSesionTexto: { color: c.peligro },
  });
