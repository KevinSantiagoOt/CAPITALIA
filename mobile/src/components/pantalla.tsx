import { ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView, Edge } from "react-native-safe-area-context";
import { useTema } from "@/theme/tema";
import { useEsTablet } from "@/theme/ancho";

type Props = {
  children: ReactNode;
  edges?: Edge[]; // lados que respetan la hora y la barra de gestos. Por defecto, solo arriba
};

// FONDO DE TODAS LAS PANTALLAS: el color de fondo con la luz verde difuminada arriba a la derecha.
// La luz queda quieta detrás y el contenido se desliza por encima, así al recargar (estirar hacia
// abajo) todo baja junto y no asoma ningún corte
export default function Pantalla({ children, edges = ["top"] }: Props) {
  const { colores } = useTema();
  // En el celular el tamaño de la luz sale del ancho de la pantalla. En la tablet crecería tanto que se
  // cortaría con una línea recta: allí lleva un radio fijo (se apaga al 78 %, antes de los 720 de alto)
  const esTablet = useEsTablet();
  const luz = esTablet ? colores.luzFondo.replace("circle at", "circle 900px at") : colores.luzFondo;
  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: esTablet ? 720 : 520,
          pointerEvents: "none",
          backgroundImage: luz,
        }}
      />
      <SafeAreaView style={{ flex: 1 }} edges={edges}>
        {children}
      </SafeAreaView>
    </View>
  );
}
