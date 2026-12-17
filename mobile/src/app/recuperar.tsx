import React, { useState, useEffect, useRef } from "react";
import { TextInput } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { apiPublica, iniciarSesion, Sesion } from "@/services/api";
import { PantallaAcceso, Campo, MensajeError, MensajeInfo, BotonPrincipal, Enlace, Separador } from "@/components/acceso";
import ReglasPassword from "@/components/reglas-password";
import { passwordSegura } from "@/utils/password";

const ESPERA_REENVIO = 60; // segundos: el backend no envía otro código antes

// OLVIDE MI CONTRASEÑA, en dos pasos:
//  1. Escribe su correo y le llega un código
//  2. Escribe el código y la contraseña nueva; entra directo y se cierran sus demás sesiones
export default function RecuperarScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [paso, setPaso] = useState<1 | 2>(1);
  const [email, setEmail] = useState(params.email ?? "");
  const [codigo, setCodigo] = useState("");
  const [password, setPassword] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [espera, setEspera] = useState(0);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const confirmarRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera(espera - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const correo = email.trim().toLowerCase();

  // PASO 1: pedir el código (también sirve para "Pedir otro código")
  const pedirCodigo = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return setError("Escribe un correo válido.");
    setError("");
    setCargando(true);
    try {
      const { status, data } = await apiPublica<{ message?: string }>("/api/auth/recuperar", { email: correo });
      if (status !== 200) throw new Error(data.message || "No se pudo enviar el código.");
      setInfo(data.message || "Te enviamos un código.");
      setEspera(ESPERA_REENVIO);
      setPaso(2);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo enviar el código.");
    } finally {
      setCargando(false);
    }
  };

  // PASO 2: código y contraseña nueva
  const cambiar = async () => {
    if (codigo.length !== 6) return setError("Escribe los 6 números del código.");
    if (!passwordSegura(password)) return setError("A la contraseña le falta cumplir alguna regla.");
    if (password !== confirmar) return setError("Las contraseñas no coinciden.");
    setError("");
    setCargando(true);
    try {
      const { status, data } = await apiPublica<Sesion & { message?: string }>("/api/auth/restablecer", {
        email: correo,
        codigo,
        password,
      });
      if (status !== 200) throw new Error(data.message || "No se pudo cambiar la contraseña.");
      await iniciarSesion(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cambiar la contraseña.");
    } finally {
      setCargando(false);
    }
  };

  if (paso === 1) {
    return (
      <PantallaAcceso titulo="Recuperar contraseña" subtitulo="Te enviaremos un código a tu correo para crear una contraseña nueva" volver cargando={cargando}>
        <Campo
          etiqueta="Correo"
          placeholder="tucorreo@ejemplo.com"
          value={email}
          onChangeText={(t) => { setEmail(t); setError(""); }}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          returnKeyType="go"
          onSubmitEditing={pedirCodigo}
        />
        <MensajeError texto={error} />
        <Separador />
        <BotonPrincipal texto="Enviar código" onPress={pedirCodigo} cargando={cargando} />
      </PantallaAcceso>
    );
  }

  return (
    <PantallaAcceso titulo="Contraseña nueva" subtitulo={`Escribe el código que enviamos a ${correo} y tu contraseña nueva`} volver cargando={cargando}>
      <MensajeInfo texto={info} />
      <Campo
        etiqueta="Código"
        placeholder="000000"
        value={codigo}
        onChangeText={(t) => { setCodigo(t.replace(/\D/g, "").slice(0, 6)); setError(""); }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        style={{ fontSize: 24, letterSpacing: 8, textAlign: "center" }}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <Campo
        ref={passwordRef}
        etiqueta="Contraseña nueva"
        clave
        placeholder="Crea una contraseña segura"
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
        conError={confirmar.length > 0 && confirmar !== password}
        textContentType="newPassword"
        autoComplete="new-password"
        returnKeyType="go"
        onSubmitEditing={cambiar}
      />
      <ReglasPassword password={password} confirmar={confirmar} />

      <MensajeError texto={error} />
      <Enlace
        texto={espera > 0 ? `Pedir otro código en ${espera} s` : "Pedir otro código"}
        deshabilitado={espera > 0}
        onPress={pedirCodigo}
      />
      <Separador />
      <BotonPrincipal texto="Cambiar contraseña" onPress={cambiar} cargando={cargando} />
    </PantallaAcceso>
  );
}
