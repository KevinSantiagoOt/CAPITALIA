import React, { useState, useMemo, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Modal,
  FlatList,
  Switch,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as SecureStore from "expo-secure-store";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/services/api";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { crearEstilosFormulario } from "@/theme/formulario";
import { useBarraClara } from "@/theme/barra-estado";
import AvisoSuperior from "@/components/aviso-superior";
import AvisoCampo from "@/components/aviso-campo";
import { errorMonto, errorTasa, errorFechaInicio, errorFechaFin } from "@/utils/validaciones";

type DeudorOpcion = { id: string; nombre: string; cedula: string };

// ---------- AYUDAS DE FECHAS ----------

// "AAAA-MM-DD" con la fecha local (toISOString la pasaría a UTC y de noche cambiaría el día)
const aTextoFecha = (fecha: Date) => {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
};

// Igual que en el backend: 31 ene + 1 mes = 28 feb
const sumarMeses = (fecha: Date, meses: number) => {
  const mes = fecha.getMonth() + meses;
  const ultimoDia = new Date(fecha.getFullYear(), mes + 1, 0).getDate();
  return new Date(fecha.getFullYear(), mes, Math.min(fecha.getDate(), ultimoDia));
};

const mostrarFecha = (fecha: Date) =>
  fecha.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });

const formatearMonto = (monto: number) => `$${Math.round(monto).toLocaleString("es-CO")}`;

// ---------- CAMPO DE FECHA ----------
// En iPhone el selector se muestra como un botón pequeño que abre el calendario.
// En Android se abre un diálogo al tocar el campo.
function CampoFecha({ valor, onCambio, minima }: { valor: Date; onCambio: (d: Date) => void; minima?: Date }) {
  const { colores, esOscuro } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  const [abierto, setAbierto] = useState(false);

  if (Platform.OS === "ios") {
    return (
      <DateTimePicker
        value={valor}
        mode="date"
        display="compact"
        themeVariant={esOscuro ? "dark" : "light"}
        locale="es-CO"
        minimumDate={minima}
        onValueChange={(_, fecha) => onCambio(fecha)}
        style={{ alignSelf: "flex-start" }}
      />
    );
  }

  return (
    <>
      <TouchableOpacity style={styles.input} onPress={() => setAbierto(true)}>
        <Text style={styles.valorFijo}>{mostrarFecha(valor)}</Text>
      </TouchableOpacity>
      {abierto && (
        <DateTimePicker
          value={valor}
          mode="date"
          themeVariant={esOscuro ? "dark" : "light"}
          minimumDate={minima}
          onValueChange={(_, fecha) => {
            setAbierto(false);
            onCambio(fecha);
          }}
          onDismiss={() => setAbierto(false)}
        />
      )}
    </>
  );
}

// Convierte "2026-09-07T00:00:00.000Z" (fecha de la BD) en un Date local del mismo día
export const desdeTextoFecha = (texto: string) => {
  const [anio, mes, dia] = texto.slice(0, 10).split("-").map(Number);
  return new Date(anio, mes - 1, dia);
};

export type DatosPrestamo = {
  deudorId: string;
  montoCapital: number;
  tasaInteres: number;
  fechaInicio: string; // "AAAA-MM-DD"
  fechaFinPlazo: string | null;
};

type Props = {
  titulo: string;
  textoBoton: string;
  // Si viene, el deudor queda fijo; si no, se elige con el selector
  deudorFijo?: { id: string; nombre: string };
  // Deudor ya elegido pero que se puede cambiar (ej. el que se acaba de crear desde el selector)
  deudorInicial?: { id: string; nombre: string };
  // Si viene, el selector muestra el botón "Crear deudor" (solo en "Nuevo préstamo")
  onCrearDeudor?: () => void;
  // Barrita verde que baja al abrir (ej. "Deudor guardado")
  aviso?: string;
  // Valores iniciales (solo al editar)
  inicial?: { monto: number; tasa: number; fechaInicio: Date; fechaFin: Date | null };
  // Solo al editar: si ya hay cuotas pagadas, la fecha de inicio no se puede cambiar
  edicion?: { tienePagadas: boolean };
  // Si lanza un error, el formulario lo muestra en una alerta
  onGuardar: (datos: DatosPrestamo) => Promise<void>;
};

// ---------- FORMULARIO DE PRESTAMO, COMPARTIDO POR "NUEVO" Y "EDITAR" ----------
export default function PrestamoForm({ titulo, textoBoton, deudorFijo, deudorInicial, onCrearDeudor, aviso, inicial, edicion, onGuardar }: Props) {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  useBarraClara();
  const [deudor, setDeudor] = useState<{ id: string; nombre: string } | null>(deudorFijo ?? deudorInicial ?? null);
  const [monto, setMonto] = useState(inicial ? String(inicial.monto) : ""); // solo dígitos, ej "2000000"
  const [tasa, setTasa] = useState(inicial && inicial.tasa > 0 ? String(inicial.tasa) : ""); // ej "4.5"
  // Apagado = préstamo sin interés (a personas de confianza): tasa 0, sin cuotas
  const [cobraInteres, setCobraInteres] = useState(inicial ? inicial.tasa > 0 : true);
  const [fechaInicio, setFechaInicio] = useState(inicial?.fechaInicio ?? new Date());
  const [tieneFin, setTieneFin] = useState(inicial ? inicial.fechaFin !== null : false);
  const [fechaFin, setFechaFin] = useState(inicial?.fechaFin ?? sumarMeses(new Date(), 6));
  const [guardando, setGuardando] = useState(false);
  const bloquearInicio = edicion?.tienePagadas ?? false;

  // Selector de deudor
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const [deudores, setDeudores] = useState<DeudorOpcion[]>([]);
  const [cargandoDeudores, setCargandoDeudores] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  const abrirSelector = async () => {
    setSelectorAbierto(true);
    setBusqueda("");
    setCargandoDeudores(true);
    try {
      const userId = await SecureStore.getItemAsync("userId");
      setDeudores(await api<DeudorOpcion[]>(`/api/alldeudores/${userId}`));
    } catch (error) {
      console.log("Error cargando deudores:", error);
    } finally {
      setCargandoDeudores(false);
    }
  };

  const deudoresFiltrados = deudores.filter(
    (d) => d.nombre.toLowerCase().includes(busqueda.toLowerCase()) || d.cedula.includes(busqueda)
  );

  // ---------- VISTA PREVIA ----------
  const montoNumero = Number(monto) || 0;
  const tasaNumero = cobraInteres ? Number(tasa.replace(",", ".")) || 0 : 0;
  const interesMensual = (montoNumero * tasaNumero) / 100;

  // Misma regla que el backend (installmentService):
  // con fecha fin se crean todas hasta el fin; sin fecha fin, las vencidas más la próxima
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  let totalCuotas = 0;
  if (tieneFin) {
    while (sumarMeses(fechaInicio, totalCuotas + 1) <= fechaFin) totalCuotas++;
  }
  let cuotasVencidas = 0;
  while (sumarMeses(fechaInicio, cuotasVencidas + 1) < hoy) cuotasVencidas++;
  if (tieneFin) cuotasVencidas = Math.min(cuotasVencidas, totalCuotas);

  // ---------- VALIDACION (reglas en utils/validaciones.ts) ----------
  // Monto y tasa se revisan al salir del campo; las fechas, apenas se eligen; al tocar Guardar, todo
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [tocados, setTocados] = useState({ deudor: false, monto: false, tasa: false });
  const errores = {
    deudor: deudor ? "" : "Elige el deudor",
    monto: errorMonto(monto),
    tasa: cobraInteres ? errorTasa(tasa) : "",
    inicio: bloquearInicio ? "" : errorFechaInicio(fechaInicio),
    fin: tieneFin ? errorFechaFin(fechaInicio, fechaFin) : "",
  };
  const avisoDeudor = tocados.deudor ? errores.deudor : "";
  const avisoMonto = tocados.monto ? errores.monto : "";
  const avisoTasa = tocados.tasa ? errores.tasa : "";

  // ---------- GUARDAR ----------
  const guardar = async () => {
    if (!deudor || Object.values(errores).some((e) => e !== "")) {
      setTocados({ deudor: true, monto: true, tasa: true });
      // Deudor, monto y tasa están arriba: se sube para que el aviso quede a la vista
      if (errores.deudor || errores.monto || errores.tasa) scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    setGuardando(true);
    try {
      await onGuardar({
        deudorId: deudor.id,
        montoCapital: montoNumero,
        tasaInteres: tasaNumero,
        fechaInicio: aTextoFecha(fechaInicio),
        fechaFinPlazo: tieneFin ? aTextoFecha(fechaFin) : null,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo guardar el préstamo";
      Alert.alert("Error", message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} disabled={guardando}>
          <Text style={styles.cancelar}>Cancelar</Text>
        </TouchableOpacity>
        <Text style={styles.titulo}>{titulo}</Text>
        <View style={{ width: 70 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView ref={scrollRef} style={styles.hoja} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          {/* Deudor: fijo si viene del detalle, seleccionable si viene de la pestaña */}
          <Text style={styles.label}>Deudor *</Text>
          {deudorFijo ? (
            <View style={[styles.input, styles.inputFijo]}>
              <Text style={styles.valorFijo}>{deudor?.nombre}</Text>
            </View>
          ) : (
            <TouchableOpacity style={[styles.input, styles.selector, avisoDeudor !== "" && styles.inputError]} onPress={abrirSelector}>
              <Text style={[styles.valorFijo, !deudor && { color: colores.textoTenue }]}>
                {deudor ? deudor.nombre : "Elegir deudor"}
              </Text>
              <Ionicons name="chevron-down" size={18} color={colores.textoTenue} />
            </TouchableOpacity>
          )}
          <AvisoCampo texto={avisoDeudor} />

          <Text style={styles.label}>Monto prestado *</Text>
          <TextInput
            style={[styles.input, avisoMonto !== "" && styles.inputError]}
            // Se muestra con puntos de miles, pero se guarda solo con dígitos
            value={monto ? Number(monto).toLocaleString("es-CO") : ""}
            onChangeText={(texto) => setMonto(texto.replace(/\D/g, "").slice(0, 12))}
            onBlur={() => setTocados((t) => ({ ...t, monto: true }))}
            placeholder="Ej: 2.000.000"
            placeholderTextColor={colores.textoTenue}
            keyboardType="number-pad"
          />
          <AvisoCampo texto={avisoMonto} />

          <View style={styles.filaSwitch}>
            <Text style={styles.labelSwitch}>Cobra interés</Text>
            <Switch
              value={cobraInteres}
              onValueChange={setCobraInteres}
              trackColor={{ false: colores.iconoTenue, true: colores.primarioTexto }}
              ios_backgroundColor={colores.iconoTenue}
            />
          </View>
          {cobraInteres ? (
            <>
              <Text style={styles.label}>Interés mensual (%) *</Text>
              <TextInput
                style={[styles.input, avisoTasa !== "" && styles.inputError]}
                value={tasa}
                onChangeText={(texto) => setTasa(texto.replace(/[^0-9.,]/g, ""))}
                onBlur={() => setTocados((t) => ({ ...t, tasa: true }))}
                placeholder="Ej: 5"
                placeholderTextColor={colores.textoTenue}
                keyboardType="decimal-pad"
              />
              <AvisoCampo texto={avisoTasa} />
            </>
          ) : (
            <Text style={styles.ayuda}>
              Sin interés: no se crean cuotas. Cada 15 días te llega un recordatorio para preguntarte si ya te lo
              devolvieron.
            </Text>
          )}

          <Text style={styles.label}>Fecha de inicio *</Text>
          {bloquearInicio ? (
            <>
              <View style={[styles.input, styles.inputFijo]}>
                <Text style={styles.valorFijo}>{mostrarFecha(fechaInicio)}</Text>
              </View>
              <Text style={styles.ayuda}>
                No se puede cambiar porque ya tiene cuotas pagadas.
              </Text>
            </>
          ) : (
            <CampoFecha valor={fechaInicio} onCambio={setFechaInicio} />
          )}
          <AvisoCampo texto={errores.inicio} />

          <View style={styles.filaSwitch}>
            <Text style={styles.labelSwitch}>Tiene fecha fin</Text>
            <Switch
              value={tieneFin}
              onValueChange={setTieneFin}
              // Apagado: gris visible sobre la hoja blanca (el gris por defecto del iPhone casi no se ve)
              trackColor={{ false: colores.iconoTenue, true: colores.primarioTexto }}
              ios_backgroundColor={colores.iconoTenue}
            />
          </View>
          {tieneFin ? (
            <CampoFecha valor={fechaFin} onCambio={setFechaFin} minima={sumarMeses(fechaInicio, 1)} />
          ) : (
            <Text style={styles.ayuda}>
              {cobraInteres
                ? "Sin fecha fin: se cobra interés cada mes hasta que devuelva el capital."
                : "Sin fecha fin: queda pendiente hasta que te lo devuelvan."}
            </Text>
          )}
          <AvisoCampo texto={errores.fin} />

          {/* Vista previa de un préstamo sin interés */}
          {montoNumero > 0 && !cobraInteres && (
            <View style={styles.preview}>
              <Text style={styles.previewTitulo}>Resumen</Text>
              <Text style={styles.previewLinea}>
                Préstamo sin interés de <Text style={styles.previewValor}>{formatearMonto(montoNumero)}</Text>
              </Text>
              {edicion ? (
                <Text style={styles.previewLinea}>
                  Si tenía cuotas sin pagar, se eliminarán. Las pagadas se conservan.
                </Text>
              ) : (
                <Text style={styles.previewLinea}>
                  No se crean cuotas. Te recordaremos cada 15 días, a las 8 a. m., que está pendiente.
                </Text>
              )}
            </View>
          )}

          {/* Vista previa para confirmar que las cuentas están bien */}
          {montoNumero > 0 && tasaNumero > 0 && (
            <View style={styles.preview}>
              <Text style={styles.previewTitulo}>Resumen</Text>
              <Text style={styles.previewLinea}>
                Cuota mensual de interés:{" "}
                <Text style={styles.previewValor}>{formatearMonto(interesMensual)}</Text>
              </Text>
              {edicion ? (
                // Al editar: qué pasa con las cuotas que ya existen
                <Text style={styles.previewLinea}>
                  Las cuotas pendientes se ajustarán a estos datos. Las pagadas no cambian.
                </Text>
              ) : (
                <>
                  <Text style={styles.previewLinea}>
                    Primera cuota: {mostrarFecha(sumarMeses(fechaInicio, 1))}
                  </Text>
                  <Text style={styles.previewLinea}>
                    {tieneFin
                      ? `Se crearán ${totalCuotas} cuota${totalCuotas !== 1 ? "s" : ""}, la última el ${mostrarFecha(sumarMeses(fechaInicio, totalCuotas))}`
                      : "Se crea una cuota cada mes hasta que devuelva el capital"}
                  </Text>
                  {cuotasVencidas > 0 && (
                    <Text style={styles.previewAviso}>
                      El préstamo empezará con {cuotasVencidas} cuota{cuotasVencidas !== 1 ? "s" : ""} vencida
                      {cuotasVencidas !== 1 ? "s" : ""}.
                    </Text>
                  )}
                </>
              )}
            </View>
          )}

          <TouchableOpacity style={styles.boton} onPress={guardar} disabled={guardando}>
            {guardando ? <ActivityIndicator color={colores.sobrePrimario} /> : <Text style={styles.botonTexto}>{textoBoton}</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Selector de deudor: hoja que sube desde abajo, con buscador */}
      <Modal
        visible={selectorAbierto}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectorAbierto(false)}
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setSelectorAbierto(false)}>
              <Text style={styles.cancelar}>Cerrar</Text>
            </TouchableOpacity>
            <Text style={styles.titulo}>Elegir deudor</Text>
            <View style={{ width: 70 }} />
          </View>
          <View style={styles.hoja}>
          {/* Crear el deudor sin salir: al guardarlo vuelve a este préstamo con él ya elegido */}
          {onCrearDeudor && (
            <TouchableOpacity
              style={[styles.boton, styles.botonCrearDeudor]}
              onPress={() => {
                setSelectorAbierto(false);
                onCrearDeudor();
              }}
            >
              <Ionicons name="person-add-outline" size={20} color={colores.sobrePrimario} />
              <Text style={styles.botonTexto}>Crear deudor</Text>
            </TouchableOpacity>
          )}
          {!cargandoDeudores && deudores.length > 0 && (
            <TextInput
              style={[styles.input, { margin: 16, marginTop: onCrearDeudor ? 12 : 20 }]}
              value={busqueda}
              onChangeText={setBusqueda}
              placeholder="Buscar por nombre o cédula"
              placeholderTextColor={colores.textoTenue}
            />
          )}
          {cargandoDeudores ? (
            <ActivityIndicator size="large" style={{ marginTop: 40 }} />
          ) : (
            <FlatList
              data={deudoresFiltrados}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={styles.vacio}>
                  {deudores.length === 0
                    ? onCrearDeudor
                      ? "Todavía no tienes deudores. Primero registra a la persona a la que le vas a prestar."
                      : "No tienes deudores. Créalo primero en la pestaña Deudores."
                    : "Sin resultados"}
                </Text>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.opcion}
                  onPress={() => {
                    setDeudor({ id: item.id, nombre: item.nombre });
                    setSelectorAbierto(false);
                  }}
                >
                  <Text style={styles.opcionNombre}>{item.nombre}</Text>
                  <Text style={styles.opcionCedula}>Cédula: {item.cedula}</Text>
                </TouchableOpacity>
              )}
            />
          )}
          </View>
        </View>
      </Modal>

      {aviso ? <AvisoSuperior texto={aviso} visible /> : null}
    </SafeAreaView>
  );
}

// Estilos comunes de formulario (theme/formulario.ts) más los propios de este formulario
const crearEstilos = (c: Colores) => ({
  ...crearEstilosFormulario(c),
  ...StyleSheet.create({
    valorFijo: { fontSize: 16, color: c.texto },
    selector: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    filaSwitch: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 18,
      marginBottom: 8,
    },
    labelSwitch: { fontSize: 14, fontWeight: "600", color: c.textoSecundario },
    preview: {
      backgroundColor: c.resumenFondo,
      borderRadius: 16,
      padding: 16,
      marginTop: 20,
    },
    previewTitulo: { fontSize: 14, fontWeight: "bold", color: c.resumenTitulo, marginBottom: 6 },
    previewLinea: { fontSize: 14, color: c.texto, marginTop: 2 },
    previewValor: { fontWeight: "bold", color: c.primarioTexto },
    previewAviso: { fontSize: 13, color: c.aviso, marginTop: 8 },
    vacio: { textAlign: "center", marginTop: 40, color: c.textoTenue, paddingHorizontal: 20 },
    botonCrearDeudor: { flexDirection: "row" as const, justifyContent: "center" as const, gap: 8, marginHorizontal: 16, marginTop: 20 },
    opcion: {
      backgroundColor: c.tarjeta,
      borderWidth: 1,
      borderColor: c.separador,
      padding: 14,
      borderRadius: 16,
      marginBottom: 10,
    },
    opcionNombre: { fontSize: 16, fontWeight: "600", color: c.texto },
    opcionCedula: { fontSize: 13, color: c.textoSecundario, marginTop: 2 },
  }),
});
