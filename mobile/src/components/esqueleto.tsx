import { useEffect, useMemo, useRef } from "react";
import { Animated, View, StyleSheet, ViewStyle, StyleProp } from "react-native";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";

// ESQUELETO DE CARGA: bloques grises que "respiran" con la forma de lo que va a aparecer.
// Se ve más rápido y ordenado que un círculo girando, y la pantalla no "salta" al cargar
// sobreOscuro: para la banda negra de arriba (bloques blancos muy tenues)
function Pulso({ style, sobreOscuro }: { style: StyleProp<ViewStyle>; sobreOscuro?: boolean }) {
  const { colores } = useTema();
  const [minimo, maximo] = sobreOscuro ? [0.1, 0.22] : [0.5, 1];
  const opacidad = useRef(new Animated.Value(minimo)).current;

  useEffect(() => {
    const animacion = Animated.loop(
      Animated.sequence([
        Animated.timing(opacidad, { toValue: maximo, duration: 700, useNativeDriver: true }),
        Animated.timing(opacidad, { toValue: minimo, duration: 700, useNativeDriver: true }),
      ])
    );
    animacion.start();
    return () => animacion.stop();
  }, [opacidad, minimo, maximo]);

  const fondo = sobreOscuro ? colores.sobreBanda : colores.neutroSuave;
  return <Animated.View style={[{ backgroundColor: fondo, borderRadius: 8 }, style, { opacity: opacidad }]} />;
}

// Bloque suelto, para armar esqueletos a la medida
export const Bloque = Pulso;

// TARJETAS DE UNA LISTA (préstamos, deudores, cuotas): círculo, nombre, monto y detalle
export function EsqueletoLista({ cantidad = 4, conMonto = true }: { cantidad?: number; conMonto?: boolean }) {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  return (
    <View style={styles.lista} accessibilityLabel="Cargando">
      {Array.from({ length: cantidad }).map((_, i) => (
        <View key={i} style={styles.tarjeta}>
          <View style={styles.fila}>
            <Pulso style={styles.circulo} />
            <Pulso style={{ height: 16, flex: 1, maxWidth: 160 }} />
            <Pulso style={{ height: 22, width: 70, borderRadius: 8 }} />
          </View>
          {conMonto && <Pulso style={{ height: 22, width: 130, marginTop: 14 }} />}
          <Pulso style={{ height: 12, width: "60%", marginTop: 10 }} />
        </View>
      ))}
    </View>
  );
}

const crearEstilos = (c: Colores) =>
  StyleSheet.create({
    lista: { padding: 16, gap: 12 },
    tarjeta: { backgroundColor: c.tarjeta, borderRadius: 16, borderWidth: 1, borderColor: c.separador, padding: 16 },
    fila: { flexDirection: "row", alignItems: "center", gap: 10 },
    circulo: { width: 38, height: 38, borderRadius: 19 },
  });
