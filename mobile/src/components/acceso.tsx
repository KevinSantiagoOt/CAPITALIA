import React, { useState, useMemo, forwardRef } from "react";
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";

// PIEZAS COMPARTIDAS DE LAS PANTALLAS DE ACCESO
// (login, crear cuenta, confirmar correo, recuperar contraseña): mismo logo, campos, error y botón

const useEstilos = () => {
  const { colores } = useTema();
  return { c: colores, styles: useMemo(() => crearEstilos(colores), [colores]) };
};

// PANTALLA: logo, título, subtítulo y el contenido. Con "volver" muestra la flecha para regresar
export function PantallaAcceso({
  titulo,
  subtitulo,
  volver,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  volver?: boolean;
  children: React.ReactNode;
}) {
  const { c, styles } = useEstilos();
  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {volver && (
            <TouchableOpacity style={styles.volver} onPress={() => router.back()} hitSlop={12}>
              <Ionicons name="arrow-back" size={24} color={c.texto} />
            </TouchableOpacity>
          )}

          {/* Logo: anillo azul con la C de Capitalia */}
          <View style={styles.logo}>
            <View style={styles.logoInterior}>
              <Text style={styles.logoLetra}>C</Text>
            </View>
          </View>

          <Text style={styles.titulo}>{titulo}</Text>
          {subtitulo ? <Text style={styles.subtitulo}>{subtitulo}</Text> : <View style={{ height: 28 }} />}

          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// CAMPO DE TEXTO CON SU ETIQUETA. Con "clave" se oculta lo escrito y aparece el ojo para verlo
type PropsCampo = TextInputProps & { etiqueta: string; clave?: boolean; conError?: boolean };

export const Campo = forwardRef<React.ComponentRef<typeof TextInput>, PropsCampo>(function Campo(
  { etiqueta, clave, conError, style, ...props },
  ref
) {
  const { c, styles } = useEstilos();
  const [ver, setVer] = useState(false);
  return (
    <>
      <Text style={styles.label}>{etiqueta}</Text>
      <View style={[styles.input, conError && styles.inputError]}>
        <TextInput
          ref={ref}
          style={[styles.inputTexto, style]}
          placeholderTextColor={c.textoTenue}
          secureTextEntry={clave && !ver}
          autoCapitalize="none"
          autoCorrect={false}
          {...props}
        />
        {clave && (
          <TouchableOpacity onPress={() => setVer(!ver)} hitSlop={10}>
            <Ionicons name={ver ? "eye-off-outline" : "eye-outline"} size={22} color={c.textoSecundario} />
          </TouchableOpacity>
        )}
      </View>
    </>
  );
});

// MENSAJE DE ERROR EN ROJO (no muestra nada si está vacío)
export function MensajeError({ texto }: { texto: string }) {
  const { c, styles } = useEstilos();
  if (!texto) return null;
  return (
    <View style={styles.mensaje}>
      <Ionicons name="alert-circle" size={18} color={c.peligro} />
      <Text style={[styles.mensajeTexto, { color: c.peligro }]}>{texto}</Text>
    </View>
  );
}

// MENSAJE INFORMATIVO EN AZUL (ej. "Te enviamos un código")
export function MensajeInfo({ texto }: { texto: string }) {
  const { c, styles } = useEstilos();
  if (!texto) return null;
  return (
    <View style={styles.mensaje}>
      <Ionicons name="mail-outline" size={18} color={c.primario} />
      <Text style={[styles.mensajeTexto, { color: c.textoSecundario }]}>{texto}</Text>
    </View>
  );
}

// BOTON AZUL GRANDE, con el indicador girando mientras carga
export function BotonPrincipal({ texto, onPress, cargando }: { texto: string; onPress: () => void; cargando?: boolean }) {
  const { c, styles } = useEstilos();
  return (
    <TouchableOpacity style={styles.boton} onPress={onPress} disabled={cargando}>
      {cargando ? <ActivityIndicator color={c.sobrePrimario} /> : <Text style={styles.botonTexto}>{texto}</Text>}
    </TouchableOpacity>
  );
}

// ENLACE DE TEXTO (ej. "¿Olvidaste tu contraseña?")
export function Enlace({
  texto,
  previo,
  onPress,
  alinear = "center",
  deshabilitado,
}: {
  texto: string;
  previo?: string;
  onPress: () => void;
  alinear?: "center" | "flex-end";
  deshabilitado?: boolean;
}) {
  const { styles } = useEstilos();
  return (
    <TouchableOpacity style={[styles.enlace, { alignSelf: alinear }]} onPress={onPress} disabled={deshabilitado} hitSlop={8}>
      <Text style={styles.enlaceTexto}>
        {previo ? <Text style={styles.enlacePrevio}>{previo} </Text> : null}
        <Text style={deshabilitado ? styles.enlacePrevio : styles.enlaceAccion}>{texto}</Text>
      </Text>
    </TouchableOpacity>
  );
}

// Empuja lo que sigue (el botón) hacia abajo de la pantalla
export const Separador = () => <View style={{ flex: 1, minHeight: 32 }} />;

const crearEstilos = (c: Colores) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.hoja },
    scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 48, paddingBottom: 16 },
    volver: { position: "absolute", left: 20, top: 16, zIndex: 1 },

    // LOGO
    logo: {
      alignSelf: "center",
      width: 76,
      height: 76,
      borderRadius: 38,
      borderWidth: 5,
      borderColor: c.primario,
      alignItems: "center",
      justifyContent: "center",
    },
    logoInterior: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: c.destacada,
      alignItems: "center",
      justifyContent: "center",
    },
    logoLetra: { fontSize: 28, fontWeight: "bold", color: c.sobreBanda },

    titulo: { fontSize: 28, fontWeight: "bold", textAlign: "center", marginTop: 24, color: c.texto },
    subtitulo: { fontSize: 15, lineHeight: 22, textAlign: "center", marginTop: 8, marginBottom: 32, color: c.textoSecundario },

    // CAMPOS
    label: { fontSize: 15, color: c.textoSecundario, marginBottom: 8 },
    input: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: c.borde,
      backgroundColor: c.tarjeta,
      borderRadius: 14,
      paddingHorizontal: 16,
      marginBottom: 18,
    },
    inputTexto: { flex: 1, color: c.texto, fontSize: 16, paddingVertical: 16 },
    inputError: { borderColor: c.peligro },

    // MENSAJES
    mensaje: { flexDirection: "row", gap: 8, alignItems: "flex-start", marginBottom: 12 },
    mensajeTexto: { flex: 1, fontSize: 15, lineHeight: 21 },

    // BOTON Y ENLACES
    boton: { backgroundColor: c.primario, borderRadius: 14, paddingVertical: 18, alignItems: "center" },
    botonTexto: { color: c.sobrePrimario, fontSize: 17, fontWeight: "600" },
    enlace: { paddingVertical: 10 },
    enlaceTexto: { fontSize: 15, textAlign: "center" },
    enlacePrevio: { color: c.textoSecundario },
    enlaceAccion: { color: c.primario, fontWeight: "600" },
  });
