import { useEffect, useState } from "react";
import { AccessibilityInfo, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { Image } from "expo-image";
import { useIsFocused } from "expo-router";
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue } from "react-native-reanimated";

// Las dos capas salen de icon.png (mismo tamaño y mismo centro): si cambia el ícono, hay que rehacerlas
const CENTRO = require("../../assets/images/logo-centro.png"); // el círculo con el $, quieto
const FLECHAS = require("../../assets/images/logo-flechas.png"); // las dos flechas, que giran

// Velocidades en grados por milisegundo
const NORMAL = 360 / 8000; // una vuelta cada 8 segundos
const RAPIDA = 360 / 1500; // una vuelta cada segundo y medio
const SUAVIDAD = 350; // milisegundos que tarda, más o menos, en pasar de una velocidad a la otra

// ¿El celular tiene activado "Reducir movimiento"? null mientras se averigua
export function useReducirMovimiento() {
  const [reducir, setReducir] = useState<boolean | null>(null);
  useEffect(() => {
    let montado = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((valor) => montado && setReducir(valor))
      .catch(() => montado && setReducir(false));
    const escucha = AccessibilityInfo.addEventListener("reduceMotionChanged", setReducir);
    return () => {
      montado = false;
      escucha.remove();
    };
  }, []);
  return reducir;
}

type PropsLogo = {
  size: number;
  girando: boolean;
  rapido: boolean;
  nitido?: boolean; // conserva la imagen en grande, para poder acercarla (animación de entrada)
  onCarga?: () => void; // una vez por cada capa (son 2)
};

// EL LOGO SOLO, sin fondo: el círculo quieto y las flechas girando
export function LogoGiratorio({ size, girando, rapido, nitido = false, onCarga }: PropsLogo) {
  const angulo = useSharedValue(0);
  const velocidad = useSharedValue(NORMAL);

  // Corre en cada cuadro, en el hilo de la interfaz: acerca la velocidad a la que toca y suma el giro.
  // Así el cambio es gradual y las flechas nunca saltan de posición
  const giro = useFrameCallback(({ timeSincePreviousFrame }) => {
    const ms = Math.min(timeSincePreviousFrame ?? 0, 64);
    const meta = rapido ? RAPIDA : NORMAL;
    const nueva = velocidad.get() + (meta - velocidad.get()) * (1 - Math.exp(-ms / SUAVIDAD));
    velocidad.set(nueva);
    angulo.set((angulo.get() + nueva * ms) % 360);
  }, false);

  const { setActive } = giro;
  useEffect(() => {
    setActive(girando);
  }, [girando, setActive]);

  const estiloGiro = useAnimatedStyle(() => ({ transform: [{ rotate: `${angulo.get()}deg` }] }));
  const imagen = { contentFit: "cover", allowDownscaling: !nitido, onLoad: onCarga, onError: onCarga } as const;

  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel="Capitalia">
      <Animated.View style={[StyleSheet.absoluteFill, estiloGiro]}>
        <Image source={FLECHAS} style={styles.capa} {...imagen} />
      </Animated.View>
      <Image source={CENTRO} style={[StyleSheet.absoluteFill, styles.capa]} {...imagen} />
    </View>
  );
}

type Props = {
  size?: number;
  cargando?: boolean; // mientras la pantalla espera al servidor, las flechas giran más rápido
  style?: StyleProp<ViewStyle>;
};

// LOGO DE CAPITALIA CON SU FONDO, para dentro de las pantallas. Se queda quieto con "Reducir
// movimiento", y también cuando la pantalla queda tapada por otra (para no gastar batería)
export default function LogoAnimado({ size = 88, cargando = false, style }: Props) {
  const enfocada = useIsFocused();
  const reducir = useReducirMovimiento();
  return (
    <View style={[styles.caja, { borderRadius: size / 4 }, style]}>
      <LogoGiratorio size={size} girando={enfocada && reducir === false} rapido={cargando} />
    </View>
  );
}

// El fondo es el negro del ícono, igual en modo claro y oscuro (es parte del logo, no del tema)
const styles = StyleSheet.create({
  caja: { backgroundColor: "#111111", overflow: "hidden" },
  capa: { width: "100%", height: "100%" },
});
