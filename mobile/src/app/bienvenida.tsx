import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { cambiarNotificaciones } from "@/services/notificaciones";
import AvisoSuperior from "@/components/aviso-superior";

const LOGO = require("../../assets/images/icon.png");

type Paso = { icono: keyof typeof Ionicons.glyphMap; titulo: string; texto: string };

const PASOS: Paso[] = [
  {
    icono: "people-outline",
    titulo: "Registra a tus deudores",
    texto: "Guarda el nombre, la cédula y el teléfono de cada persona a la que le prestas. Todo queda en un solo lugar.",
  },
  {
    icono: "cash-outline",
    titulo: "Crea sus préstamos",
    texto:
      "Con interés, la app crea sola la cuota de cada mes y te muestra cuáles están vencidas. Sin interés, anotas los abonos y ves cuánto le falta por pagar.",
  },
  {
    icono: "document-text-outline",
    titulo: "Marca los pagos y guarda las letras",
    texto:
      "Toca una cuota para marcarla como pagada y guarda la foto o el PDF de cada letra firmada. En Inicio ves lo vencido y lo que tienes por cobrar.",
  },
  {
    icono: "notifications-outline",
    titulo: "Te recordamos cada cobro",
    texto: "Recibe un aviso a las 8 a. m. el día antes y el día que vence cada cuota, y cuando termina un plazo.",
  },
];

// BIENVENIDA Y GUIA "COMO FUNCIONA", en páginas que se pasan deslizando o con los botones.
// - Cuenta nueva (verificar.tsx la abre al confirmar el correo): baja el aviso "Correo verificado",
//   la primera página da la bienvenida con el logo y siguen los 4 pasos. La última pide el permiso
//   de notificaciones explicando para qué es, y al terminar lleva a Inicio.
// - Desde Ajustes (?desde=ajustes): solo los 4 pasos, para leer, y vuelve a Ajustes.
export default function BienvenidaScreen() {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  const { desde } = useLocalSearchParams<{ desde?: string }>();
  const desdeAjustes = desde === "ajustes";
  const { width } = useWindowDimensions();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [pagina, setPagina] = useState(0);
  const [pidiendo, setPidiendo] = useState(false);
  const [nombre, setNombre] = useState("");

  // La página de bienvenida solo va para la cuenta nueva
  const totalPaginas = PASOS.length + (desdeAjustes ? 0 : 1);
  const ultima = pagina === totalPaginas - 1;

  useEffect(() => {
    if (desdeAjustes) return;
    SecureStore.getItemAsync("userName").then((n) => setNombre(n?.trim().split(/\s+/)[0] ?? ""));
  }, [desdeAjustes]);

  const irA = (i: number) => {
    scrollRef.current?.scrollTo({ x: i * width, animated: true });
    setPagina(i);
  };

  const alDeslizar = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setPagina(Math.round(e.nativeEvent.contentOffset.x / width));

  const terminar = () => {
    if (desdeAjustes) return router.back();
    router.replace("/home");
  };

  // Pide el permiso del sistema (si lo niega, se puede activar luego en Ajustes) y sigue
  const activarRecordatorios = async () => {
    setPidiendo(true);
    try {
      await cambiarNotificaciones(true);
    } finally {
      setPidiendo(false);
      terminar();
    }
  };

  // "Ahora no": se guarda la respuesta como apagado. Sin esto, si el celular ya tenía dado el
  // permiso, los recordatorios quedaban activados igual (y si no, Inicio lo volvía a pedir)
  const dejarSinRecordatorios = async () => {
    setPidiendo(true);
    try {
      await cambiarNotificaciones(false);
    } finally {
      setPidiendo(false);
      terminar();
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.arriba}>
        {!ultima && (
          <TouchableOpacity onPress={() => (desdeAjustes ? router.back() : irA(totalPaginas - 1))} hitSlop={12}>
            <Text style={styles.saltar}>{desdeAjustes ? "Cerrar" : "Saltar"}</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={alDeslizar}
        style={{ flex: 1 }}
      >
        {!desdeAjustes && (
          <View style={[styles.pagina, { width }]}>
            <Image source={LOGO} style={styles.logo} />
            <Text style={styles.titulo}>{nombre ? `Bienvenido a Capitalia, ${nombre}` : "Bienvenido a Capitalia"}</Text>
            <Text style={styles.texto}>
              Nos encanta tenerte aquí. Desde hoy tus préstamos van a estar claros y al día.
            </Text>
            <Text style={[styles.texto, { marginTop: 12 }]}>Te mostramos en 4 pasos cómo funciona.</Text>
          </View>
        )}
        {PASOS.map((p) => (
          <View key={p.titulo} style={[styles.pagina, { width }]}>
            <View style={styles.circulo}>
              <Ionicons name={p.icono} size={52} color={colores.primarioTexto} />
            </View>
            <Text style={styles.titulo}>{p.titulo}</Text>
            <Text style={styles.texto}>{p.texto}</Text>
          </View>
        ))}
      </ScrollView>

      {/* Puntos: el de la página actual es más largo */}
      <View style={styles.puntos} accessibilityLabel={`Página ${pagina + 1} de ${totalPaginas}`}>
        {Array.from({ length: totalPaginas }, (_, i) => (
          <View key={i} style={[styles.punto, i === pagina && styles.puntoActivo]} />
        ))}
      </View>

      <View style={styles.abajo}>
        {!ultima ? (
          <TouchableOpacity style={styles.boton} onPress={() => irA(pagina + 1)}>
            <Text style={styles.botonTexto}>{pagina === 0 && !desdeAjustes ? "Ver cómo funciona" : "Siguiente"}</Text>
          </TouchableOpacity>
        ) : desdeAjustes ? (
          <TouchableOpacity style={styles.boton} onPress={() => router.back()}>
            <Text style={styles.botonTexto}>Listo</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity style={styles.boton} onPress={activarRecordatorios} disabled={pidiendo}>
              <Text style={styles.botonTexto}>Activar recordatorios</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secundario} onPress={dejarSinRecordatorios} disabled={pidiendo} hitSlop={8}>
              <Text style={styles.secundarioTexto}>Ahora no</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Al final para que quede encima de todo */}
      <AvisoSuperior texto="Correo verificado" visible={!desdeAjustes} />
    </SafeAreaView>
  );
}

const crearEstilos = (c: Colores) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.hoja },
    arriba: { height: 44, alignItems: "flex-end", justifyContent: "center", paddingHorizontal: 24 },
    saltar: { color: c.textoSecundario, fontSize: 16, fontWeight: "600" },
    pagina: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 36 },
    logo: { width: 112, height: 112, borderRadius: 28, marginBottom: 32 },
    circulo: {
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: c.primarioSuave,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 36,
    },
    titulo: { fontSize: 26, fontWeight: "bold", color: c.texto, textAlign: "center", marginBottom: 14 },
    texto: { fontSize: 17, lineHeight: 25, color: c.textoSecundario, textAlign: "center" },
    puntos: { flexDirection: "row", justifyContent: "center", gap: 8, marginBottom: 28 },
    punto: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.separador },
    puntoActivo: { width: 24, backgroundColor: c.primarioTexto },
    abajo: { paddingHorizontal: 24, paddingBottom: 16, minHeight: 110 },
    boton: { backgroundColor: c.primario, paddingVertical: 17, borderRadius: 14, alignItems: "center" },
    botonTexto: { color: c.sobrePrimario, fontSize: 17, fontWeight: "600" },
    secundario: { alignItems: "center", paddingVertical: 14 },
    secundarioTexto: { color: c.textoSecundario, fontSize: 16, fontWeight: "600" },
  });
