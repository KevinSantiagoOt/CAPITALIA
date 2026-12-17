import { useState, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, cerrarSesion } from "@/services/api";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { crearEstilosFormulario } from "@/theme/formulario";
import { useBarraClara } from "@/theme/barra-estado";

// ELIMINAR MI CUENTA (Apple y Google lo exigen a las apps que permiten crear cuentas)
// Explica qué se borra, pide la contraseña y una última confirmación
export default function EliminarCuentaScreen() {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  useBarraClara();

  const [password, setPassword] = useState("");
  const [eliminando, setEliminando] = useState(false);

  const eliminar = async () => {
    setEliminando(true);
    try {
      await api("/api/perfil/eliminar", { method: "POST", body: { password } });
      Alert.alert("Cuenta eliminada", "Tu cuenta y toda su información fueron eliminadas.", [
        { text: "OK", onPress: cerrarSesion },
      ]);
    } catch (error) {
      Alert.alert("Error", error instanceof Error ? error.message : "No se pudo eliminar la cuenta");
    } finally {
      setEliminando(false);
    }
  };

  const confirmar = () => {
    if (!password) return Alert.alert("Falta la contraseña", "Escribe tu contraseña para confirmar.");
    Alert.alert(
      "¿Eliminar tu cuenta?",
      "Se borrarán para siempre tus deudores, préstamos, cuotas y letras. Esto no se puede deshacer.",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Eliminar", style: "destructive", onPress: eliminar },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} disabled={eliminando}>
          <Text style={styles.cancelar}>Cancelar</Text>
        </TouchableOpacity>
        <Text style={styles.titulo}>Eliminar cuenta</Text>
        <View style={{ width: 70 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView style={styles.hoja} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <View style={styles.aviso}>
            <Text style={styles.avisoTitulo}>Esto borra todo y no se puede deshacer</Text>
            <Text style={styles.avisoTexto}>Al eliminar tu cuenta se borran para siempre:</Text>
            <Text style={styles.avisoTexto}>- Tus deudores y sus datos</Text>
            <Text style={styles.avisoTexto}>- Tus préstamos y todas sus cuotas</Text>
            <Text style={styles.avisoTexto}>- Las letras (fotos y PDF) que subiste</Text>
          </View>

          <Text style={styles.label}>Escribe tu contraseña para confirmar</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            placeholder="Tu contraseña"
            placeholderTextColor={colores.textoTenue}
          />

          <TouchableOpacity style={styles.botonEliminar} onPress={confirmar} disabled={eliminando}>
            {eliminando ? (
              <ActivityIndicator color={colores.sobreBanda} />
            ) : (
              <Text style={[styles.botonTexto, styles.botonEliminarTexto]}>Eliminar mi cuenta</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const crearEstilos = (c: Colores) => ({
  ...crearEstilosFormulario(c),
  ...StyleSheet.create({
    aviso: { backgroundColor: c.peligroSuave, borderRadius: 16, padding: 16, gap: 4 },
    avisoTitulo: { color: c.peligro, fontWeight: "bold", fontSize: 16, marginBottom: 6 },
    avisoTexto: { color: c.texto, fontSize: 15, lineHeight: 22 },
    botonEliminar: { backgroundColor: c.peligro, borderRadius: 14, paddingVertical: 18, alignItems: "center", marginTop: 32 },
    botonEliminarTexto: { color: c.sobreBanda }, // blanco sobre el rojo
  }),
});
