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

type Props = {
  size?: number;
  cargando?: boolean; // mientras la pantalla espera al servidor, las flechas giran más rápido
  style?: StyleProp<ViewStyle>;
};

// LOGO DE CAPITALIA CON LAS FLECHAS GIRANDO. Se queda quieto si el celular tiene activado
// "Reducir movimiento", y también cuando la pantalla queda tapada por otra (para no gastar batería)
export default function LogoAnimado({ size = 88, cargando = false, style }: Props) {
  const enfocada = useIsFocused();
  const [reducir, setReducir] = useState(true); // quieto hasta saber la preferencia del celular
  const angulo = useSharedValue(0);
  const velocidad = useSharedValue(NORMAL);

  useEffect(() => {
    let montado = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((valor) => montado && setReducir(valor))
      .catch(() => {});
    const escucha = AccessibilityInfo.addEventListener("reduceMotionChanged", setReducir);
    return () => {
      montado = false;
      escucha.remove();
    };
  }, []);

  // Corre en cada cuadro, en el hilo de la interfaz: acerca la velocidad a la que toca y suma el giro.
  // Así el cambio es gradual y las flechas nunca saltan de posición
  const giro = useFrameCallback(({ timeSincePreviousFrame }) => {
    const ms = Math.min(timeSincePreviousFrame ?? 0, 64);
    const meta = cargando ? RAPIDA : NORMAL;
    const nueva = velocidad.get() + (meta - velocidad.get()) * (1 - Math.exp(-ms / SUAVIDAD));
    velocidad.set(nueva);
    angulo.set((angulo.get() + nueva * ms) % 360);
  }, false);

  const { setActive } = giro;
  const activo = enfocada && !reducir;
  useEffect(() => {
    setActive(activo);
  }, [activo, setActive]);

  const estiloGiro = useAnimatedStyle(() => ({ transform: [{ rotate: `${angulo.get()}deg` }] }));

  return (
    <View
      style={[styles.caja, { width: size, height: size, borderRadius: size / 4 }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Capitalia"
    >
      <Animated.View style={[StyleSheet.absoluteFill, estiloGiro]}>
        <Image source={FLECHAS} style={styles.capa} contentFit="cover" />
      </Animated.View>
      <Image source={CENTRO} style={[StyleSheet.absoluteFill, styles.capa]} contentFit="cover" />
    </View>
  );
}

// El fondo es el negro del ícono, igual en modo claro y oscuro (es parte del logo, no del tema)
const styles = StyleSheet.create({
  caja: { backgroundColor: "#111111", overflow: "hidden" },
  capa: { width: "100%", height: "100%" },
});
