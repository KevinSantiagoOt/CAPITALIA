import { Children, ReactNode } from "react";
import { View } from "react-native";
import { useEsTablet } from "@/theme/ancho";

type Props = {
  children: ReactNode;
  separacion?: number; // espacio entre las dos columnas
  entreFilas?: number; // espacio entre una fila y la siguiente
  una?: boolean; // dejar una sola columna también en la tablet (ej. si el lado derecho quedaría vacío)
};

// DOS COLUMNAS EN LA TABLET; en el celular, los hijos uno debajo del otro, como siempre.
// Sirve para tarjetas (cada hijo ocupa media fila) y para partir una pantalla en dos lados
// (dos hijos: <>lado izquierdo</> y <>lado derecho</>)
export default function Columnas({ children, separacion = 12, entreFilas = 0, una = false }: Props) {
  const esTablet = useEsTablet();
  if (!esTablet || una) return <>{children}</>;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: entreFilas, marginHorizontal: -separacion / 2 }}>
      {Children.toArray(children).map((hijo, i) => (
        <View key={i} style={{ width: "50%", paddingHorizontal: separacion / 2 }}>
          {hijo}
        </View>
      ))}
    </View>
  );
}

// Lo mismo para las listas largas (FlatList con numColumns): envuelve cada tarjeta
export function Celda({ children }: { children: ReactNode }) {
  const esTablet = useEsTablet();
  if (!esTablet) return <>{children}</>;
  return <View style={{ width: "50%", paddingHorizontal: 6 }}>{children}</View>;
}
