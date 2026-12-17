// PALETAS DE COLORES DE LA APP
// Todas las pantallas usan el mismo fondo (components/pantalla.tsx): casi blanco en modo claro o casi
// negro en oscuro, con una luz verde difuminada arriba a la derecha y tarjetas translúcidas encima.
// Cada pantalla usa estos nombres en vez de colores fijos ("#fff"), así cambia sola entre claro y oscuro.

export const claro = {
  fondo: "#fbfdfc", // fondo de las pantallas
  // Degradados (sintaxis de CSS, los dibuja React Native sin librerías). Terminan en el mismo verde
  // transparente, no en "transparent", que mancharía de gris el borde
  luzFondo:
    "radial-gradient(circle at 90% 0%, rgba(126, 222, 174, 0.60) 0%, rgba(193, 239, 216, 0.55) 32%, rgba(193, 239, 216, 0) 78%)",
  luzTarjeta: "linear-gradient(135deg, rgba(255, 255, 255, 0.85), rgba(193, 239, 216, 0.55))", // tarjeta principal
  bordeLuz: "rgba(31, 107, 71, 0.28)", // borde de la tarjeta principal
  tarjeta: "rgba(255, 255, 255, 0.72)", // tarjetas y campos, translúcidos
  hoja: "#ffffff", // lo que debe tapar lo de atrás: barra de pestañas y ventanas que suben desde abajo
  texto: "#111827",
  textoSecundario: "#666666",
  textoTenue: "#6f7974", // placeholders y textos vacíos
  borde: "#dddddd",
  separador: "rgba(17, 24, 39, 0.09)", // bordes finos de las tarjetas
  inputFijo: "rgba(17, 24, 39, 0.05)", // campos que no se pueden editar
  iconoTenue: "#c4c4c4",
  sombra: "#000000",

  primario: "#c1efd8", // menta: SOLO de relleno (botones, chips). Como texto o ícono no se lee en claro
  sobrePrimario: "#111111", // texto encima de un botón menta
  primarioTexto: "#1f6b47", // el menta para textos, íconos, bordes e interruptores: verde oscuro en claro
  primarioSuave: "#e3f7ed",
  peligro: "#dc2626",
  peligroSuave: "#fee2e2",
  exito: "#16a34a",
  exitoSuave: "#dcfce7",
  aviso: "#b45309",
  avisoSuave: "#fef3c7",
  neutro: "#4b5563",
  neutroSuave: "rgba(17, 24, 39, 0.06)",

  chip: "rgba(17, 24, 39, 0.08)", // botones del filtro sin seleccionar
  chipTexto: "#666666",
  resumenFondo: "#f0fbf5", // cuadro verde claro de resumen en el formulario de préstamo
  resumenTitulo: "#14472f",

  sobreColor: "#ffffff", // texto encima de un botón rojo o verde
};

export type Colores = typeof claro;

export const oscuro: Colores = {
  fondo: "#0a0f0d", // casi negro con un toque de verde
  luzFondo:
    "radial-gradient(circle at 90% 0%, rgba(72, 190, 132, 0.46) 0%, rgba(31, 107, 71, 0.40) 32%, rgba(31, 107, 71, 0) 78%)",
  luzTarjeta: "linear-gradient(135deg, rgba(130, 220, 175, 0.26), rgba(130, 220, 175, 0.07))",
  bordeLuz: "rgba(193, 239, 216, 0.38)",
  tarjeta: "rgba(255, 255, 255, 0.06)",
  hoja: "#131a17",
  texto: "#f4f4f5",
  textoSecundario: "#a1a1aa",
  textoTenue: "#8b948f",
  borde: "#3f3f46",
  separador: "rgba(255, 255, 255, 0.12)",
  inputFijo: "rgba(255, 255, 255, 0.10)",
  iconoTenue: "#52525b",
  sombra: "#000000",

  primario: "#c1efd8",
  sobrePrimario: "#111111",
  primarioTexto: "#c1efd8", // sobre fondo oscuro el menta sí se lee
  primarioSuave: "rgba(193, 239, 216, 0.18)",
  peligro: "#f87171",
  peligroSuave: "rgba(248, 113, 113, 0.15)",
  exito: "#4ade80",
  exitoSuave: "rgba(74, 222, 128, 0.15)",
  aviso: "#fbbf24",
  avisoSuave: "rgba(251, 191, 36, 0.15)",
  neutro: "#d4d4d8",
  neutroSuave: "rgba(255, 255, 255, 0.10)",

  chip: "rgba(255, 255, 255, 0.12)",
  chipTexto: "#a1a1aa",
  resumenFondo: "rgba(193, 239, 216, 0.12)",
  resumenTitulo: "#daf6e8",

  sobreColor: "#ffffff",
};
