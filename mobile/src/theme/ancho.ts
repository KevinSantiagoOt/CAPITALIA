import { useWindowDimensions } from "react-native";

// TABLET: el contenido no se estira de lado a lado. Cada tipo de pantalla tiene un ancho máximo
// y queda centrado; en el celular nunca se alcanza, así que allí no cambia nada
export const ANCHO_LISTA = 1000; // listas, Inicio y detalles (en la tablet van en dos columnas)
export const ANCHO_FORM = 600; // formularios y ventanas que suben desde abajo
export const ANCHO_ACCESO = 460; // login, crear cuenta, bienvenida

// Desde este ancho la pantalla se reparte en dos columnas
const DESDE_TABLET = 700;

export const useEsTablet = () => useWindowDimensions().width >= DESDE_TABLET;

// Estilo para centrar con un máximo. En un ScrollView va en contentContainerStyle: así se puede
// deslizar también tocando los lados. No usarlo junto a marginHorizontal (se saldría): usar padding
export const columna = (max: number) => ({ width: "100%", maxWidth: max, alignSelf: "center" }) as const;
