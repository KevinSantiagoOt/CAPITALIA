import React, { useState, useRef } from "react";
import { TextInput } from "react-native";
import { router } from "expo-router";
import { apiPublica } from "@/services/api";
import { PantallaAcceso, Campo, MensajeError, BotonPrincipal, Enlace, Separador } from "@/components/acceso";

// CREAR CUENTA: nombre, correo y contraseña. El backend envía un código al correo
// y esta pantalla lleva a "Confirma tu correo"
export default function RegistroScreen() {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const confirmarRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const crear = async () => {
    const correo = email.trim().toLowerCase();
    if (!nombre.trim() || !correo || !password) return setError("Completa todos los campos.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return setError("El correo no es válido.");
    if (password.length < 8) return setError("La contraseña debe tener al menos 8 caracteres.");
    if (password !== confirmar) return setError("Las contraseñas no coinciden.");

    setError("");
    setCargando(true);
    try {
      const { status, data } = await apiPublica<{ message?: string }>("/api/auth/registro", {
        nombre: nombre.trim(),
        email: correo,
        password,
      });
      if (status !== 200) throw new Error(data.message || "No se pudo crear la cuenta.");
      router.push({ pathname: "/verificar", params: { email: correo } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo crear la cuenta.");
    } finally {
      setCargando(false);
    }
  };

  return (
    <PantallaAcceso titulo="Crear cuenta" subtitulo="Lleva tus préstamos en orden desde hoy" volver>
      <Campo
        etiqueta="Nombre"
        placeholder="Tu nombre"
        value={nombre}
        onChangeText={(t) => { setNombre(t); setError(""); }}
        autoCapitalize="words"
        autoCorrect
        textContentType="name"
        autoComplete="name"
        returnKeyType="next"
        maxLength={100}
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <Campo
        ref={emailRef}
        etiqueta="Correo"
        placeholder="tucorreo@ejemplo.com"
        value={email}
        onChangeText={(t) => { setEmail(t); setError(""); }}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <Campo
        ref={passwordRef}
        etiqueta="Contraseña"
        clave
        placeholder="Mínimo 8 caracteres"
        value={password}
        onChangeText={(t) => { setPassword(t); setError(""); }}
        textContentType="newPassword"
        autoComplete="new-password"
        returnKeyType="next"
        onSubmitEditing={() => confirmarRef.current?.focus()}
      />
      <Campo
        ref={confirmarRef}
        etiqueta="Repite la contraseña"
        clave
        placeholder="Escríbela otra vez"
        value={confirmar}
        onChangeText={(t) => { setConfirmar(t); setError(""); }}
        textContentType="newPassword"
        autoComplete="new-password"
        returnKeyType="go"
        onSubmitEditing={crear}
      />

      <MensajeError texto={error} />
      <Separador />

      <BotonPrincipal texto="Crear cuenta" onPress={crear} cargando={cargando} />
      <Enlace previo="¿Ya tienes cuenta?" texto="Ingresar" onPress={() => router.back()} />
    </PantallaAcceso>
  );
}
