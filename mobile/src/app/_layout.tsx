// En SDK 58 expo-router trae su propia copia de la navegación: el tema hay que importarlo
// de "expo-router", no de "@react-navigation/native", o la barra de pestañas no lo ve
import { Stack, ThemeProvider, DarkTheme, DefaultTheme } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { TemaProvider, useTema } from "@/theme/tema";
import { MontosProvider } from "@/theme/montos";
import Entrada from "@/components/entrada";

// La navegación (barra de pestañas, fondo entre pantallas) también usa los colores del tema
function Navegacion() {
  const { colores, esOscuro } = useTema();
  const base = esOscuro ? DarkTheme : DefaultTheme;
  const temaNavegacion = {
    ...base,
    colors: {
      ...base.colors,
      primary: colores.primarioTexto,
      background: colores.fondo,
      card: colores.hoja,
      text: colores.texto,
      border: colores.separador,
    },
  };

  return (
    <ThemeProvider value={temaNavegacion}>
      <StatusBar style={esOscuro ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <TemaProvider>
        <MontosProvider>
          <Navegacion />
        </MontosProvider>
        {/* Animación al abrir la app, encima de todo */}
        <Entrada />
      </TemaProvider>
    </SafeAreaProvider>
  );
}
