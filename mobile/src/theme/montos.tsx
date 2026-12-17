import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";

const PREFERENCIA = "ocultarMontos"; // "si" = ocultos

const MASCARA = "$ •••••";

type ContextoMontos = {
  ocultos: boolean;
  alternar: () => void;
  // "$2.000.000", o "$ •••••" si están ocultos. Solo para lo que se MUESTRA en pantalla:
  // en las confirmaciones (Alert) y los formularios va siempre el monto real, para saber qué se confirma
  formatearMonto: (monto: string | number) => string;
};

const formatoReal = (monto: string | number) => `$${Math.round(Number(monto)).toLocaleString("es-CO")}`;

const Contexto = createContext<ContextoMontos>({
  ocultos: false,
  alternar: () => {},
  formatearMonto: formatoReal,
});

// OCULTAR MONTOS (el ojito de Inicio): para abrir la app delante de otras personas, por ejemplo
// de un deudor, sin que se vea cuánto se ha prestado. Aplica en todas las pantallas a la vez y
// el celular lo recuerda. Va en app/_layout.tsx, alrededor de toda la app
export function MontosProvider({ children }: { children: React.ReactNode }) {
  // Ocultos hasta leer la preferencia, para que nunca se alcancen a ver por un instante
  const [ocultos, setOcultos] = useState(true);

  useEffect(() => {
    SecureStore.getItemAsync(PREFERENCIA)
      .then((v) => setOcultos(v === "si"))
      .catch(() => setOcultos(false));
  }, []);

  const alternar = useCallback(() => {
    const ahora = !ocultos;
    setOcultos(ahora);
    SecureStore.setItemAsync(PREFERENCIA, ahora ? "si" : "no").catch(() => {});
  }, [ocultos]);

  const valor = useMemo(
    () => ({
      ocultos,
      alternar,
      formatearMonto: (monto: string | number) => (ocultos ? MASCARA : formatoReal(monto)),
    }),
    [ocultos, alternar]
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useMontos = () => useContext(Contexto);
