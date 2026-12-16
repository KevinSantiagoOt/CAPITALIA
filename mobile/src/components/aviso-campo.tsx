import { Text } from "react-native";
import { useTema } from "@/theme/tema";

type Props = {
  texto: string;
  duda?: boolean; // ámbar: solo pide revisar y deja guardar. Sin esto, rojo: hay que corregirlo
};

// AVISO PEQUEÑO DEBAJO DE UN CAMPO, mientras se escribe (no muestra nada si está vacío)
export default function AvisoCampo({ texto, duda }: Props) {
  const { colores } = useTema();
  if (!texto) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={{ color: duda ? colores.aviso : colores.peligro, fontSize: 13, marginTop: 6 }}>
      {texto}
    </Text>
  );
}
