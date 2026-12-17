import { useSyncExternalStore } from "react";

// AVISO DE QUE LA PRIMERA PANTALLA YA ESTA LISTA (Inicio con sus datos, o el login)
// Lo espera la animación de entrada (components/entrada.tsx) para abrirse
let lista = false;
const oyentes = new Set<() => void>();

export const marcarPantallaLista = () => {
  if (lista) return;
  lista = true;
  oyentes.forEach((avisar) => avisar());
};

const suscribir = (avisar: () => void) => {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
};

export const usePantallaLista = () => useSyncExternalStore(suscribir, () => lista, () => false);
