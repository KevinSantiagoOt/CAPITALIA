import * as SecureStore from "expo-secure-store";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";

// La dirección del backend sale de EXPO_PUBLIC_API_URL:
// - En desarrollo, del archivo mobile/.env.local (la IP del PC, ej. http://192.168.100.6:3000)
// - En la app de la beta, de la configuración del build (la URL del servidor en internet)
// Si se cambia, reiniciar Expo con "npx expo start -c" para que la tome
export const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? "";
if (!BASE_URL) console.error("Falta EXPO_PUBLIC_API_URL: créala en mobile/.env.local");

// ABRE UNA PANTALLA SIN DEJAR NADA DETRÁS, al entrar o salir de la cuenta.
// replace() solo cambia la pantalla de encima: las de abajo (Ajustes, Crear cuenta con los datos
// escritos...) seguían ahí y se volvía a ellas con "atrás". dismissAll() las cierra primero
function irSinHistorial(destino: "/login" | "/home" | "/bienvenida") {
  if (router.canDismiss()) router.dismissAll();
  router.replace(destino);
}

// GUARDA LA SESION QUE DEVUELVE EL BACKEND (login, confirmar correo, contraseña nueva) Y ENTRA A LA APP
export type Sesion = { token: string; nombre: string; id: string };
// destino: a dónde ir después (la cuenta recién creada va a la guía de bienvenida)
export async function iniciarSesion(sesion: Sesion, destino: "/home" | "/bienvenida" = "/home") {
  await SecureStore.setItemAsync("userToken", sesion.token);
  await SecureStore.setItemAsync("userName", sesion.nombre);
  await SecureStore.setItemAsync("userId", String(sesion.id));
  irSinHistorial(destino);
}

// PETICIONES DE LAS PANTALLAS DE ACCESO (login, crear cuenta, recuperar contraseña)
// No usan api(): ahí no hay sesión, y un 401 o un 403 significan otra cosa (contraseña
// incorrecta, correo sin confirmar), no "sesión vencida". Devuelve el estado y la respuesta
export async function apiPublica<T = any>(path: string, body: unknown): Promise<{ status: number; data: T }> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    // fetch falla sin respuesta: el servidor está apagado o no hay internet
    throw new Error("No se pudo conectar con Capitalia. Revisa tu conexión e intenta de nuevo.");
  }
  const text = await response.text();
  return { status: response.status, data: (text ? JSON.parse(text) : {}) as T };
}

// BORRA LA SESION GUARDADA Y VUELVE AL LOGIN
// También borra los recordatorios programados: no deben sonar con datos de otra sesión
export async function cerrarSesion() {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await SecureStore.deleteItemAsync("userToken");
  await SecureStore.deleteItemAsync("userName");
  await SecureStore.deleteItemAsync("userId");
  irSinHistorial("/login");
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
};

export async function api<T = any>(path: string, options: Options = {}): Promise<T> {
  const token = await SecureStore.getItemAsync("userToken");

  // Los archivos (FormData) se envían tal cual: fetch arma solo el Content-Type multipart
  const esArchivo = options.body instanceof FormData;

  const response = await fetch(`${BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...(esArchivo ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: esArchivo ? (options.body as FormData) : options.body ? JSON.stringify(options.body) : undefined,
  });

  // Si el token venció o es inválido, limpiamos la sesión y volvemos al login
  if (response.status === 401) {
    await cerrarSesion();
    throw new Error("Sesión expirada");
  }

  // Algunas respuestas (como un DELETE) pueden venir sin cuerpo
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new Error(data?.message || data?.error || "Error en la petición");
  }

  return data as T;
}