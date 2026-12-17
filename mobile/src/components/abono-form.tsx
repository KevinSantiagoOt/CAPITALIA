import { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Platform,
  ActivityIndicator,
  KeyboardAvoidingView,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { api } from "@/services/api";
import { aTextoFecha } from "@/utils/fechas";
import AvisoCampo from "@/components/aviso-campo";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { ANCHO_FORM, columna } from "@/theme/ancho";

type Props = {
  visible: boolean;
  prestamoId: string;
  saldo: number; // lo que todavía debe: el abono no puede pasar de aquí
  fechaInicio: Date; // el abono no puede ser anterior al préstamo
  onCerrar: () => void;
  onGuardado: (resultado: { cerrado: boolean }) => void;
};

const formatearMonto = (monto: number) => `$${Math.round(monto).toLocaleString("es-CO")}`;
const mostrarFecha = (fecha: Date) => fecha.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });

// REGISTRAR UN ABONO A UN PRESTAMO SIN INTERES: cuánto y qué día (hoy por defecto, sin días futuros)
// Se abre como una hoja desde abajo
export default function AbonoForm({ visible, prestamoId, saldo, fechaInicio, onCerrar, onGuardado }: Props) {
  const { colores, esOscuro } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  const [monto, setMonto] = useState(""); // solo dígitos, ej "150000"
  const [fecha, setFecha] = useState(new Date());
  const [calendarioAndroid, setCalendarioAndroid] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  // Cada vez que se abre, empieza vacío y con la fecha de hoy
  useEffect(() => {
    if (visible) {
      setMonto("");
      setFecha(new Date());
      setError("");
    }
  }, [visible]);

  const montoNumero = Number(monto) || 0;
  const avisoMonto = montoNumero > saldo ? `No puede pasar de lo que debe (${formatearMonto(saldo)}).` : "";

  const guardar = async () => {
    if (montoNumero <= 0) return setError("Escribe cuánto abonó.");
    if (avisoMonto) return; // ya se ve debajo del campo
    setError("");
    setGuardando(true);
    try {
      const resultado = await api<{ cerrado: boolean }>(`/api/prestamos/${prestamoId}/abonos`, {
        method: "POST",
        body: { monto: montoNumero, fecha: aTextoFecha(fecha) },
      });
      onGuardado(resultado);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo registrar el abono.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <TouchableOpacity style={styles.fondo} activeOpacity={1} onPress={onCerrar} />
        <View style={styles.hoja}>
          <View style={styles.hojaContenido}>
            <Text style={styles.titulo}>Registrar abono</Text>
            <Text style={styles.subtitulo}>Debe {formatearMonto(saldo)}</Text>

            <Text style={styles.label}>¿Cuánto abonó?</Text>
            <TextInput
              style={[styles.input, avisoMonto !== "" && { borderColor: colores.peligro }]}
              // Se muestra con puntos de miles, pero se guarda solo con dígitos
              value={monto ? Number(monto).toLocaleString("es-CO") : ""}
              onChangeText={(t) => { setMonto(t.replace(/\D/g, "")); setError(""); }}
              placeholder="Ej: 100.000"
              placeholderTextColor={colores.textoTenue}
              keyboardType="number-pad"
              autoFocus
            />
            <AvisoCampo texto={avisoMonto} />

            <Text style={styles.label}>¿Qué día?</Text>
            {Platform.OS === "ios" ? (
              <DateTimePicker
                value={fecha}
                mode="date"
                display="compact"
                locale="es-CO"
                maximumDate={new Date()}
                minimumDate={fechaInicio}
                themeVariant={esOscuro ? "dark" : "light"}
                onValueChange={(_, elegida) => setFecha(elegida)}
                style={{ alignSelf: "flex-start" }}
              />
            ) : (
              <>
                <TouchableOpacity style={styles.input} onPress={() => setCalendarioAndroid(true)}>
                  <Text style={{ fontSize: 16, color: colores.texto }}>{mostrarFecha(fecha)}</Text>
                </TouchableOpacity>
                {calendarioAndroid && (
                  <DateTimePicker
                    value={fecha}
                    mode="date"
                    maximumDate={new Date()}
                    minimumDate={fechaInicio}
                    onValueChange={(_, elegida) => { setCalendarioAndroid(false); setFecha(elegida); }}
                    onDismiss={() => setCalendarioAndroid(false)}
                  />
                )}
              </>
            )}

            {error !== "" && <Text style={styles.error}>{error}</Text>}

            <View style={styles.botones}>
              <TouchableOpacity style={styles.botonCancelar} onPress={onCerrar} disabled={guardando}>
                <Text style={styles.botonCancelarTexto}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.botonGuardar} onPress={guardar} disabled={guardando}>
                {guardando ? (
                  <ActivityIndicator color={colores.sobrePrimario} />
                ) : (
                  <Text style={styles.botonGuardarTexto}>Guardar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const crearEstilos = (c: Colores) =>
  StyleSheet.create({
    fondo: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }, // oscurece la pantalla de atrás
    hojaContenido: columna(ANCHO_FORM),
    hoja: {
      backgroundColor: c.hoja,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      padding: 20,
      paddingBottom: 36,
    },
    titulo: { fontSize: 20, fontWeight: "bold", color: c.texto },
    subtitulo: { fontSize: 14, color: c.textoSecundario, marginTop: 2 },
    label: { fontSize: 14, fontWeight: "600", color: c.textoSecundario, marginTop: 18, marginBottom: 8 },
    input: {
      backgroundColor: c.tarjeta,
      color: c.texto,
      borderWidth: 1,
      borderColor: c.borde,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 15,
      fontSize: 18,
    },
    error: { color: c.peligro, fontSize: 14, marginTop: 14 },
    botones: { flexDirection: "row", gap: 10, marginTop: 24 },
    botonCancelar: { flex: 1, backgroundColor: c.neutroSuave, padding: 16, borderRadius: 14, alignItems: "center" },
    botonCancelarTexto: { color: c.neutro, fontWeight: "600", fontSize: 16 },
    botonGuardar: { flex: 1, backgroundColor: c.primario, padding: 16, borderRadius: 14, alignItems: "center" },
    botonGuardarTexto: { color: c.sobrePrimario, fontWeight: "600", fontSize: 16 },
  });
