import React, { useState, useEffect, useMemo, useRef } from "react";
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
import AvisoCampo from "@/components/aviso-campo";
import {
  LARGOS_DEUDOR,
  DeudorExistente,
  errorNombre,
  errorCedula,
  dudaCedula,
  dudaTelefono,
  dudaNombreRepetido,
  dudaTelefonoRepetido,
} from "@/utils/validaciones";

export type DatosDeudor = {
  nombre: string;
  cedula: string;
  telefono: string | null;
  direccion: string | null;
};

type Props = {
  titulo: string;
  textoBoton: string;
  inicial?: DatosDeudor & { id: string }; // al editar; el id evita compararlo consigo mismo
  // Recibe los datos ya limpios; si lanza un error, el formulario lo muestra en una alerta
  onGuardar: (datos: DatosDeudor) => Promise<void>;
};

// FORMULARIO DE DEUDOR, COMPARTIDO POR "NUEVO" Y "EDITAR"
// Cada campo se revisa al salir de él (para no regañar a mitad de escribirlo) y, desde ahí,
// el aviso se actualiza mientras se corrige. Las reglas están en utils/validaciones.ts
export default function DeudorForm({ titulo, textoBoton, inicial, onGuardar }: Props) {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilosFormulario(colores), [colores]);
  useBarraClara();

  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [cedula, setCedula] = useState(inicial?.cedula ?? "");
  const [telefono, setTelefono] = useState(inicial?.telefono ?? "");
  const [direccion, setDireccion] = useState(inicial?.direccion ?? "");
  const [guardando, setGuardando] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Campos por los que ya pasó (al tocar Guardar se revisan todos)
  const [tocados, setTocados] = useState({ nombre: false, cedula: false, telefono: false });
  const tocar = (campo: keyof typeof tocados) => setTocados((t) => ({ ...t, [campo]: true }));
  const [cedulaRepetida, setCedulaRepetida] = useState(""); // lo que respondió el servidor

  // Los demás deudores, para avisar si el nombre o el teléfono se repiten.
  // Si no cargan (sin internet), simplemente no sale el aviso
  const [otros, setOtros] = useState<DeudorExistente[]>([]);
  const idPropio = inicial?.id;
  useEffect(() => {
    const cargar = async () => {
      try {
        const userId = await SecureStore.getItemAsync("userId");
        const [activos, archivados] = await Promise.all([
          api<DeudorExistente[]>(`/api/alldeudores/${userId}`),
          api<DeudorExistente[]>(`/api/alldeudores/${userId}?archivados=true`),
        ]);
        setOtros([...activos, ...archivados].filter((d) => d.id !== idPropio));
      } catch (error) {
        console.log("Error cargando deudores:", error);
      }
    };
    cargar();
  }, [idPropio]);

  // Salen apenas coincide, sin esperar a salir del campo: así se ven antes de tocar Guardar
  const nombreRepetido = dudaNombreRepetido(nombre, otros);
  const telefonoRepetido = dudaTelefonoRepetido(telefono, otros);

  const avisoNombre = tocados.nombre ? errorNombre(nombre) : "";
  const avisoCedula = cedulaRepetida || (tocados.cedula ? errorCedula(cedula) : "");

  const guardar = async () => {
    if (errorNombre(nombre) || errorCedula(cedula)) {
      setTocados({ nombre: true, cedula: true, telefono: true });
      scrollRef.current?.scrollTo({ y: 0, animated: true }); // los obligatorios están arriba
      return;
    }

    setGuardando(true);
    try {
      await onGuardar({
        nombre: nombre.trim(),
        cedula: cedula.trim(),
        telefono: telefono.trim() || null,
        direccion: direccion.trim() || null,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo guardar el deudor";
      // La cédula repetida se avisa en su campo; lo demás (sin conexión, etc.), en una alerta
      if (message.startsWith("Ya tienes un deudor")) {
        setCedulaRepetida(message);
        scrollRef.current?.scrollTo({ y: 0, animated: true });
      } else {
        Alert.alert("Error", message);
      }
    } finally {
      setGuardando(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Encabezado propio, porque el Stack raíz tiene headerShown: false */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} disabled={guardando}>
          <Text style={styles.cancelar}>Cancelar</Text>
        </TouchableOpacity>
        <Text style={styles.titulo}>{titulo}</Text>
        <View style={{ width: 70 }} />
      </View>

      {/* Sube el formulario cuando aparece el teclado, para que no tape los campos */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView ref={scrollRef} style={styles.hoja} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Nombre *</Text>
          <TextInput
            style={[styles.input, avisoNombre !== "" && styles.inputError]}
            value={nombre}
            onChangeText={setNombre}
            onBlur={() => tocar("nombre")}
            maxLength={LARGOS_DEUDOR.nombre}
            placeholder="Ej: Juan Pérez"
            placeholderTextColor={colores.textoTenue}
            autoCapitalize="words"
          />
          <AvisoCampo texto={avisoNombre} />
          <AvisoCampo duda texto={nombreRepetido} />

          <Text style={styles.label}>Cédula *</Text>
          <TextInput
            style={[styles.input, avisoCedula !== "" && styles.inputError]}
            value={cedula}
            // Solo números, aunque se pegue "1.234.567"
            onChangeText={(t) => { setCedula(t.replace(/\D/g, "").slice(0, LARGOS_DEUDOR.cedula)); setCedulaRepetida(""); }}
            onBlur={() => tocar("cedula")}
            placeholder="Solo números"
            placeholderTextColor={colores.textoTenue}
            keyboardType="number-pad"
          />
          <AvisoCampo texto={avisoCedula} />
          {avisoCedula === "" && tocados.cedula && <AvisoCampo duda texto={dudaCedula(cedula)} />}

          <Text style={styles.label}>Teléfono</Text>
          <TextInput
            style={styles.input}
            value={telefono}
            onChangeText={setTelefono}
            onBlur={() => tocar("telefono")}
            maxLength={LARGOS_DEUDOR.telefono}
            placeholder="Ej: 3001234567"
            placeholderTextColor={colores.textoTenue}
            keyboardType="phone-pad"
          />
          <AvisoCampo duda texto={telefonoRepetido || (tocados.telefono ? dudaTelefono(telefono) : "")} />

          <Text style={styles.label}>Dirección</Text>
          <TextInput
            style={styles.input}
            value={direccion}
            onChangeText={setDireccion}
            maxLength={LARGOS_DEUDOR.direccion}
            placeholder="Ej: Calle 10 #20-30"
            placeholderTextColor={colores.textoTenue}
          />

          <TouchableOpacity style={styles.boton} onPress={guardar} disabled={guardando}>
            {guardando ? (
              <ActivityIndicator color={colores.sobrePrimario} />
            ) : (
              <Text style={styles.botonTexto}>{textoBoton}</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

