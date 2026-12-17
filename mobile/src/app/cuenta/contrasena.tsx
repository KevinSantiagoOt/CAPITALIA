import { useState, useEffect, useMemo } from "react";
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
} from "react-native";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/services/api";
import { useTema } from "@/theme/tema";
import { crearEstilosFormulario } from "@/theme/formulario";
import { useBarraClara } from "@/theme/barra-estado";
import ReglasPassword from "@/components/reglas-password";
import { passwordSegura } from "@/utils/password";

const ESPERA_REENVIO = 60; // segundos: el backend no envía otro código antes

// CAMBIAR CONTRASEÑA, en dos pasos:
//  1. Se envía un código al correo de la cuenta (prueba de que es el dueño, aunque otro tenga el celular)
//  2. Código + contraseña nueva. Las demás sesiones se cierran; este celular recibe una sesión nueva
export default function ContrasenaScreen() {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilosFormulario(colores), [colores]);
  useBarraClara();

  const [correo, setCorreo] = useState("");
  const [paso, setPaso] = useState<1 | 2>(1);
  const [codigo, setCodigo] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [cargando, setCargando] = useState(false);
  const [espera, setEspera] = useState(0);

  useEffect(() => {
    api<{ email: string }>("/api/perfil")
      .then((perfil) => setCorreo(perfil.email))
      .catch((error) => console.log("Error cargando perfil:", error));
  }, []);

  // Cuenta regresiva para poder pedir otro código
  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera(espera - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const enviarCodigo = async () => {
    setCargando(true);
    try {
      const respuesta = await api<{ message: string }>("/api/perfil/password/codigo", { method: "POST" });
      setPaso(2);
      setEspera(ESPERA_REENVIO);
      Alert.alert("Código enviado", respuesta.message);
    } catch (error) {
      Alert.alert("Error", error instanceof Error ? error.message : "No se pudo enviar el código");
    } finally {
      setCargando(false);
    }
  };

  const guardar = async () => {
    if (codigo.length !== 6) return Alert.alert("Falta el código", "Escribe los 6 números que te llegaron al correo");
    if (!passwordSegura(nueva)) return Alert.alert("Contraseña poco segura", "A la nueva contraseña le falta cumplir alguna de las reglas");
    if (nueva !== confirmar) return Alert.alert("No coinciden", "La nueva contraseña y la confirmación no son iguales");

    setCargando(true);
    try {
      // Cambiar la contraseña cierra todas las sesiones; el backend devuelve una nueva para este celular
      const respuesta = await api<{ token?: string }>("/api/perfil/password", { method: "PUT", body: { codigo, nueva } });
      if (respuesta.token) await SecureStore.setItemAsync("userToken", respuesta.token);
      Alert.alert("Contraseña actualizada", undefined, [{ text: "OK", onPress: () => router.back() }]);
    } catch (error) {
      Alert.alert("Error", error instanceof Error ? error.message : "No se pudo cambiar la contraseña");
    } finally {
      setCargando(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} disabled={cargando}>
          <Text style={styles.cancelar}>Cancelar</Text>
        </TouchableOpacity>
        <Text style={styles.titulo}>Cambiar contraseña</Text>
        <View style={{ width: 70 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView style={styles.hoja} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          {paso === 1 ? (
            <>
              <Text style={[styles.label, { marginTop: 4 }]}>Confirma que eres tú</Text>
              <Text style={[styles.ayuda, { fontSize: 15, lineHeight: 22 }]}>
                Te enviaremos un código a {correo || "tu correo"} para confirmar que eres tú antes de
                cambiar la contraseña.
              </Text>

              <TouchableOpacity style={styles.boton} onPress={enviarCodigo} disabled={cargando || !correo}>
                {cargando ? <ActivityIndicator color={colores.sobrePrimario} /> : <Text style={styles.botonTexto}>Enviar código</Text>}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={[styles.ayuda, { fontSize: 15, lineHeight: 22, marginTop: 4 }]}>
                Escribe el código que enviamos a {correo}. Si no lo ves, revisa la carpeta de spam.
              </Text>

              <Text style={styles.label}>Código</Text>
              <TextInput
                style={[styles.input, { fontSize: 22, letterSpacing: 8, textAlign: "center" }]}
                value={codigo}
                onChangeText={(t) => setCodigo(t.replace(/\D/g, "").slice(0, 6))}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                placeholderTextColor={colores.textoTenue}
              />
              <TouchableOpacity onPress={enviarCodigo} disabled={espera > 0 || cargando} style={{ alignSelf: "center", paddingVertical: 10 }}>
                <Text style={{ color: espera > 0 ? colores.textoTenue : colores.primarioTexto, fontWeight: "600" }}>
                  {espera > 0 ? `Pedir otro código en ${espera} s` : "Pedir otro código"}
                </Text>
              </TouchableOpacity>

              <Text style={styles.label}>Nueva contraseña</Text>
              <TextInput style={styles.input} value={nueva} onChangeText={setNueva} secureTextEntry autoCapitalize="none" autoCorrect={false} textContentType="newPassword" autoComplete="new-password" />

              <Text style={styles.label}>Confirmar nueva contraseña</Text>
              <TextInput
                style={[styles.input, confirmar.length > 0 && confirmar !== nueva && { borderColor: colores.peligro }]}
                value={confirmar}
                onChangeText={setConfirmar}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="newPassword"
                autoComplete="new-password"
              />
              <ReglasPassword password={nueva} confirmar={confirmar} />

              <TouchableOpacity style={styles.boton} onPress={guardar} disabled={cargando}>
                {cargando ? <ActivityIndicator color={colores.sobrePrimario} /> : <Text style={styles.botonTexto}>Cambiar contraseña</Text>}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
