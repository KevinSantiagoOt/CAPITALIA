import { useEffect, useRef, useState } from "react";
import { Text, TextProps, AccessibilityInfo } from "react-native";

type Props = TextProps & {
  valor: number;
  formato: (n: number) => string; // ej. n => "$" + n.toLocaleString("es-CO")
  duracion?: number;
};

// NUMERO QUE SUBE HASTA SU VALOR al aparecer (y al cambiar, desde el anterior).
// Es el único movimiento que Inicio hace solo, junto con el anillo: dice "esto es lo que importa".
// Quien pidió menos movimiento en su celular ve el número final de una vez
export default function NumeroAnimado({ valor, formato, duracion = 1100, ...props }: Props) {
  const [mostrado, setMostrado] = useState(0);
  const desde = useRef(0);

  useEffect(() => {
    let frame = 0;
    let cancelado = false;
    const inicio = desde.current;
    AccessibilityInfo.isReduceMotionEnabled().then((reducir) => {
      if (cancelado) return;
      if (reducir || inicio === valor) {
        desde.current = valor;
        return setMostrado(valor);
      }
      const t0 = Date.now();
      const paso = () => {
        const t = Math.min(1, (Date.now() - t0) / duracion);
        const suave = 1 - Math.pow(1 - t, 3); // arranca rápido y frena al final
        setMostrado(inicio + (valor - inicio) * suave);
        if (t < 1) frame = requestAnimationFrame(paso);
        else desde.current = valor;
      };
      frame = requestAnimationFrame(paso);
    });
    return () => {
      cancelado = true;
      cancelAnimationFrame(frame);
    };
  }, [valor, duracion]);

  // El lector de pantalla siempre lee el valor final, no los números de paso
  return (
    <Text accessibilityLabel={formato(valor)} {...props}>
      {formato(mostrado)}
    </Text>
  );
}
