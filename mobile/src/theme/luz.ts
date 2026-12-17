import { ViewStyle } from "react-native";

// LA LUZ DE CAPITALIA: degradados verdes sobre fondo oscuro (siempre oscuro, en los dos modos).
// React Native los dibuja solo, con la misma sintaxis de CSS: no hace falta ninguna librería.
// Terminan en el mismo verde transparente, no en "transparent", que mancharía de gris el borde

// Resplandor que entra por la esquina de arriba a la derecha
export const luzFondo: ViewStyle = {
  backgroundImage:
    "radial-gradient(circle at 90% 0%, rgba(72, 190, 132, 0.46) 0%, rgba(31, 107, 71, 0.40) 32%, rgba(31, 107, 71, 0) 78%)",
};

// Tarjeta principal: como un vidrio iluminado desde arriba a la izquierda
export const luzTarjeta: ViewStyle = {
  backgroundImage: "linear-gradient(135deg, rgba(130, 220, 175, 0.26), rgba(130, 220, 175, 0.07))",
};
