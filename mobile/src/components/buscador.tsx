import { useMemo } from "react";
import { View, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";

// BUSCADOR DE LAS LISTAS (préstamos, deudores): lupa, texto y una X para borrar
export default function Buscador({
  valor,
  onCambio,
  placeholder,
}: {
  valor: string;
  onCambio: (texto: string) => void;
  placeholder: string;
}) {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  return (
    <View style={styles.contenedor}>
      <Ionicons name="search" size={18} color={colores.textoTenue} />
      <TextInput
        style={styles.input}
        value={valor}
        onChangeText={onCambio}
        placeholder={placeholder}
        placeholderTextColor={colores.textoTenue}
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="never"
      />
      {valor !== "" && (
        <TouchableOpacity onPress={() => onCambio("")} hitSlop={10} accessibilityLabel="Borrar búsqueda">
          <Ionicons name="close-circle" size={18} color={colores.textoTenue} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const crearEstilos = (c: Colores) =>
  StyleSheet.create({
    contenedor: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: c.neutroSuave,
      borderRadius: 14,
      paddingHorizontal: 14,
      marginHorizontal: 16,
      marginTop: 14,
    },
    input: { flex: 1, color: c.texto, fontSize: 15, paddingVertical: 11 },
  });
