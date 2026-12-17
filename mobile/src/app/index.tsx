import { useEffect } from "react";
import * as SecureStore from "expo-secure-store";
import { router } from "expo-router";

// Decide a dónde entrar. No dibuja nada: mientras tanto se ve la animación de entrada
export default function Index() {
  useEffect(() => {
    SecureStore.getItemAsync("userToken").catch(() => null).then((token) => {
      if (token) {
        router.replace("/home");
      } else {
        router.replace("/login");
      }
    });
  }, []);

  return null;
}