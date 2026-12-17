import { useState, useCallback, useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView, Switch, Linking } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Pantalla from "@/components/pantalla";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { ANCHO_FORM, columna } from "@/theme/ancho";
import { recordatoriosFuncionando, cambiarNotificaciones } from "@/services/notificaciones";

// Cuándo avisa cada cosa. Si cambia services/notificaciones.ts o utils/atrasos.ts, cambiar esto también
const AVISOS: { icono: keyof typeof Ionicons.glyphMap; titulo: string; texto: string }[] = [
  { icono: "calendar-outline", titulo: "Cuotas", texto: "El día antes y el día que vencen." },
  {
    icono: "alert-circle-outline",
    titulo: "Cuotas vencidas",
    texto: "Cada 3 días y, después del primer mes, cada semana.",
  },
  { icono: "time-outline", titulo: "Plazos", texto: "7 días antes y el día que terminan." },
  { icono: "cash-outline", titulo: "Préstamos sin interés", texto: "Cada 15 días, hasta que te paguen." },
];

// NOTIFICACIONES (desde Ajustes): el interruptor de los recordatorios y qué avisa la app
export default function NotificacionesScreen() {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  const [recordatorios, setRecordatorios] = useState(false);

  // El permiso se puede quitar desde los ajustes del celular: se revisa cada vez
  useFocusEffect(
    useCallback(() => {
      recordatoriosFuncionando().then(setRecordatorios);
    }, [])
  );

  const cambiarRecordatorios = async (activar: boolean) => {
    setRecordatorios(activar);
    const funcionando = await cambiarNotificaciones(activar);
    setRecordatorios(funcionando);
    // Si el celular tiene bloqueadas las notificaciones de la app, solo se pueden activar desde sus ajustes
    if (activar && !funcionando) {
      Alert.alert(
        "Notificaciones bloqueadas",
        "Para recibir los recordatorios, permite las notificaciones de Capitalia en los ajustes del celular.",
        [
          { text: "Ahora no", style: "cancel" },
          { text: "Abrir ajustes", onPress: () => Linking.openSettings() },
        ]
      );
    }
  };

  return (
    <Pantalla>
      <View style={styles.encabezado}>
        <TouchableOpacity style={styles.atras} onPress={() => router.back()} hitSlop={12} accessibilityLabel="Volver">
          <Ionicons name="arrow-back" size={24} color={colores.texto} />
        </TouchableOpacity>
        <Text style={styles.titulo}>Notificaciones</Text>
      </View>

      <ScrollView contentContainerStyle={styles.contenido}>
        <View style={[styles.grupo, styles.fila]}>
          <Text style={styles.filaTexto}>Recordatorios</Text>
          <Switch
            value={recordatorios}
            onValueChange={cambiarRecordatorios}
            trackColor={{ false: colores.iconoTenue, true: colores.primarioTexto }}
            ios_backgroundColor={colores.iconoTenue}
            accessibilityLabel="Recordatorios"
          />
        </View>

        <Text style={styles.ayuda}>Te avisamos a las 8 a. m.:</Text>
        <View style={styles.grupo}>
          {AVISOS.map((a, i) => (
            <View key={a.titulo} style={[styles.aviso, i > 0 && styles.avisoSeparado]}>
              <Ionicons name={a.icono} size={20} color={colores.primarioTexto} />
              <View style={{ flex: 1 }}>
                <Text style={styles.avisoTitulo}>{a.titulo}</Text>
                <Text style={styles.avisoTexto}>{a.texto}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </Pantalla>
  );
}

const crearEstilos = (c: Colores) =>
  StyleSheet.create({
    encabezado: {
      ...columna(ANCHO_FORM),
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 12,
      paddingHorizontal: 56, // espacio para la flecha
      minHeight: 48,
    },
    atras: { position: "absolute", left: 16, top: 10 },
    titulo: { fontSize: 17, fontWeight: "bold", color: c.texto },

    contenido: { ...columna(ANCHO_FORM), padding: 16, paddingBottom: 40 },
    grupo: { backgroundColor: c.tarjeta, borderWidth: 1, borderColor: c.separador, borderRadius: 16 },
    fila: { flexDirection: "row", alignItems: "center", padding: 16 },
    filaTexto: { flex: 1, fontSize: 16, fontWeight: "600", color: c.texto },
    ayuda: { fontSize: 14, color: c.textoSecundario, marginLeft: 4, marginTop: 24, marginBottom: 8 },

    aviso: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 },
    avisoSeparado: { borderTopWidth: 1, borderTopColor: c.separador },
    avisoTitulo: { fontSize: 15, fontWeight: "600", color: c.texto },
    avisoTexto: { fontSize: 14, color: c.textoSecundario, marginTop: 2 },
  });
