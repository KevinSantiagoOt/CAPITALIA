import { useEffect, useMemo, useRef } from "react";
import { Animated, View, StyleSheet, ViewStyle, StyleProp } from "react-native";
import { useTema } from "@/theme/tema";
import { Colores } from "@/theme/colores";
import { ANCHO_LISTA, columna } from "@/theme/ancho";
import Columnas from "@/components/columnas";

// ESQUELETO DE CARGA: bloques grises que "respiran" con la forma de lo que va a aparecer.
// Se ve más rápido y ordenado que un círculo girando, y la pantalla no "salta" al cargar
function Pulso({ style }: { style: StyleProp<ViewStyle> }) {
  const { colores } = useTema();
  const opacidad = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const animacion = Animated.loop(
      Animated.sequence([
        Animated.timing(opacidad, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacidad, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ])
    );
    animacion.start();
    return () => animacion.stop();
  }, [opacidad]);

  return <Animated.View style={[{ backgroundColor: colores.chip, borderRadius: 8 }, style, { opacity: opacidad }]} />;
}

// Bloque suelto, para armar esqueletos a la medida
export const Bloque = Pulso;

// TARJETAS DE UNA LISTA (préstamos, deudores, cuotas): círculo, nombre, monto y detalle
export function EsqueletoLista({ cantidad = 4, conMonto = true }: { cantidad?: number; conMonto?: boolean }) {
  const { colores } = useTema();
  const styles = useMemo(() => crearEstilos(colores), [colores]);
  return (
    <View style={styles.lista} accessibilityLabel="Cargando">
      <Columnas entreFilas={12}>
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
      </Columnas>
    </View>
  );
}

const crearEstilos = (c: Colores) =>
  StyleSheet.create({
    lista: { ...columna(ANCHO_LISTA), padding: 16, gap: 12 },
    tarjeta: { backgroundColor: c.tarjeta, borderRadius: 16, borderWidth: 1, borderColor: c.separador, padding: 16 },
    fila: { flexDirection: "row", alignItems: "center", gap: 10 },
    circulo: { width: 38, height: 38, borderRadius: 19 },
  });
