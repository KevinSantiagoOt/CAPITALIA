import { useMemo } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";

type Props = {
  icono: keyof typeof Ionicons.glyphMap;
  titulo: string;
  texto?: string;
  // Botón opcional para empezar (ej. "Crear préstamo")
  accion?: { texto: string; onPress: () => void };
};

// ESTADO VACIO: cuando una lista no tiene nada, explica por qué y qué hacer, en vez de un texto suelto
export default function Vacio({ icono, titulo, texto, accion }: Props) {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  return (
    <View style={styles.contenedor}>
      <View style={styles.circulo}>
        <Ionicons name={icono} size={30} color={colores.primarioTexto} />
      </View>
      <Text style={styles.titulo}>{titulo}</Text>
      {texto ? <Text style={styles.texto}>{texto}</Text> : null}
      {accion && (
        <TouchableOpacity style={styles.boton} onPress={accion.onPress}>
          <Text style={styles.botonTexto}>{accion.texto}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const crearEstilos = (c: Colores) =>
  StyleSheet.create({
    contenedor: { alignItems: "center", paddingVertical: 40, paddingHorizontal: 24 },
    circulo: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: c.primarioSuave,
      alignItems: "center",
      justifyContent: "center",
    },
    titulo: { fontSize: 17, fontWeight: "bold", color: c.texto, marginTop: 16, textAlign: "center" },
    texto: { fontSize: 14, lineHeight: 20, color: c.textoSecundario, marginTop: 6, textAlign: "center", maxWidth: 300 },
    boton: { backgroundColor: c.primario, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 22, marginTop: 20 },
    botonTexto: { color: c.sobrePrimario, fontWeight: "600", fontSize: 15 },
  });
