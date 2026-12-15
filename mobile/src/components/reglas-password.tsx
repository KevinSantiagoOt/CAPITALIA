import { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { REGLAS_PASSWORD } from "@/utils/password";

type Props = {
  password: string;
  confirmar?: string; // si se pasa, agrega la regla "Las dos contraseñas coinciden"
};

// LISTA DE REGLAS DE LA CONTRASEÑA, visible antes de escribir.
// Cada regla empieza con un círculo gris y se pone en verde con su chulo apenas se cumple,
// así el usuario sabe qué le falta sin tener que equivocarse primero
export default function ReglasPassword({ password, confirmar }: Props) {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);

  const reglas = REGLAS_PASSWORD.map((r) => ({ texto: r.texto, cumple: r.cumple(password) }));
  if (confirmar !== undefined) {
    reglas.push({ texto: "Las dos contraseñas coinciden", cumple: confirmar.length > 0 && confirmar === password });
  }

  return (
    <View style={styles.caja} accessibilityLabel="Requisitos de la contraseña">
      {reglas.map((r) => (
        <View key={r.texto} style={styles.fila} accessibilityLabel={`${r.texto}: ${r.cumple ? "cumple" : "falta"}`}>
          <Ionicons
            name={r.cumple ? "checkmark-circle" : "ellipse-outline"}
            size={18}
            color={r.cumple ? colores.exito : colores.textoTenue}
          />
          <Text style={[styles.texto, r.cumple && styles.textoCumple]}>{r.texto}</Text>
        </View>
      ))}
    </View>
  );
}

const crearEstilos = (c: Colores) =>
  StyleSheet.create({
    caja: { marginTop: 12, gap: 6 },
    fila: { flexDirection: "row", alignItems: "center", gap: 8 },
    texto: { fontSize: 14, color: c.textoSecundario },
    textoCumple: { color: c.exito },
  });
