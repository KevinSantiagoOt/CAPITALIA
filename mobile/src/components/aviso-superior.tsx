import { useEffect, useMemo, useRef } from "react";
import { Animated, Text, View, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { ANCHO_FORM, columna } from "@/theme/ancho";

type Props = {
  texto: string;
  visible: boolean;
  duracion?: number; // milisegundos que se queda abajo antes de volver a subir
};

// BARRITA QUE BAJA DESDE ARRIBA (ej. "Correo verificado"), se queda un momento y vuelve a subir sola.
// Va encima de todo (position absolute): ponerla al final de la pantalla para que no la tape nada
export default function AvisoSuperior({ texto, visible, duracion = 2800 }: Props) {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  const insets = useSafeAreaInsets();
  const posicion = useRef(new Animated.Value(-140)).current; // empieza escondida arriba

  useEffect(() => {
    if (!visible) return;
    Animated.sequence([
      Animated.spring(posicion, { toValue: 0, useNativeDriver: true, friction: 8 }),
      Animated.delay(duracion),
      Animated.timing(posicion, { toValue: -140, duration: 250, useNativeDriver: true }),
    ]).start();
  }, [visible, duracion, posicion]);

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.margen, { top: insets.top + 8, transform: [{ translateY: posicion }] }]}
    >
      <View style={styles.aviso}>
        <Ionicons name="checkmark-circle" size={22} color={colores.exito} />
        <Text style={styles.texto}>{texto}</Text>
      </View>
    </Animated.View>
  );
}

const crearEstilos = (c: Colores) =>
  StyleSheet.create({
    margen: { position: "absolute", left: 0, right: 0, paddingHorizontal: 16 },
    aviso: {
      ...columna(ANCHO_FORM),
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: c.exitoSuave,
      borderRadius: 16,
      paddingVertical: 14,
      paddingHorizontal: 16,
      shadowColor: c.sombra,
      shadowOpacity: 0.15,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 6,
    },
    texto: { color: c.exito, fontSize: 16, fontWeight: "600", flex: 1 },
  });
