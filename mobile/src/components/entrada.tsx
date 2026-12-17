import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet } from "react-native";
import { SplashScreen } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as Notifications from "expo-notifications";
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { LogoGiratorio, useReducirMovimiento } from "@/components/logo-animado";
import { usePantallaLista } from "@/utils/entrada";

// La imagen de arranque del celular se queda hasta que el logo de aquí esté dibujado en el mismo sitio
SplashScreen.preventAutoHideAsync().catch(() => {});

// Mismo tamaño y fondo que la imagen de arranque (app.json: imageWidth 160, #111111), para que no
// se note el paso de una a otra. 174 porque en splash-icon.png el dibujo ocupa un poco más que aquí
const TAMANO = 174;

const MINIMO = 700; // milisegundos girando, aunque todo cargue al instante
const MINIMO_AVISO = 200; // si se abrió tocando un recordatorio: directo al préstamo
const MAXIMO = 3000; // con internet lento no se espera más: se abre Inicio todavía cargando
const SALIDA = 480; // lo que tarda el logo en acercarse y desvanecerse

const abiertaPorAviso = () => {
  if (Platform.OS === "web") return false;
  try {
    return Notifications.getLastNotificationResponse() !== null;
  } catch {
    return false;
  }
};

// ANIMACION AL ABRIR LA APP: el logo gira mientras carga la primera pantalla; cuando está lista, se
// acerca, se desvanece y la deja ver. Va en app/_layout.tsx, encima de todo, y sale una sola vez:
// volver a la app desde otra no la repite
export default function Entrada() {
  const lista = usePantallaLista();
  const reducir = useReducirMovimiento();
  const [visible, setVisible] = useState(false); // el logo ya se dibujó
  const [minimo, setMinimo] = useState(false);
  const [maximo, setMaximo] = useState(false);
  const [terminada, setTerminada] = useState(false);
  const capas = useRef(0);
  const salida = useSharedValue(0); // 0 = logo quieto en el centro, 1 = ya se fue

  const alCargarCapa = () => {
    capas.current += 1;
    if (capas.current >= 2) setVisible(true);
  };

  // Por si alguna imagen no avisa que cargó: la app nunca se puede quedar en la imagen de arranque
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 1000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!visible) return;
    SplashScreen.hideAsync().catch(() => {});
    const a = setTimeout(() => setMinimo(true), abiertaPorAviso() ? MINIMO_AVISO : MINIMO);
    const b = setTimeout(() => setMaximo(true), MAXIMO);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [visible]);

  const saliendo = (lista && minimo) || maximo;
  useEffect(() => {
    if (!saliendo) return;
    // Never: con "Reducir movimiento" Reanimated saltaría al final; aquí igual se desvanece, sin acercarse
    salida.set(withTiming(1, { duration: SALIDA, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.Never }));
    const t = setTimeout(() => setTerminada(true), SALIDA + 60);
    return () => clearTimeout(t);
  }, [saliendo, salida]);

  // El logo se va antes que el fondo: si llegara entero al final, el círculo blanco encandilaría
  const estiloFondo = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, (salida.get() - 0.25) / 0.75) }));
  const estiloLogo = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, salida.get() / 0.8),
    transform: [{ scale: reducir === false ? 1 + salida.get() * 4 : 1 }],
  }));

  if (terminada) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.fondo, estiloFondo]} pointerEvents={saliendo ? "none" : "auto"}>
      <StatusBar style="light" />
      <Animated.View style={estiloLogo}>
        <LogoGiratorio size={TAMANO} girando={visible && reducir === false} rapido nitido onCarga={alCargarCapa} />
      </Animated.View>
    </Animated.View>
  );
}

// El negro de la imagen de arranque, igual en modo claro y oscuro
const styles = StyleSheet.create({
  fondo: { backgroundColor: "#111111", alignItems: "center", justifyContent: "center", overflow: "hidden" },
});
