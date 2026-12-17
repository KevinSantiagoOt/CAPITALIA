import React, { useState, useRef } from "react";
import { TextInput } from "react-native";
import { router } from "expo-router";
import { apiPublica } from "@/services/api";
import { PantallaAcceso, Campo, MensajeError, CasillaLegal, BotonPrincipal, Enlace, Separador } from "@/components/acceso";
import AvisoCampo from "@/components/aviso-campo";
import ReglasPassword from "@/components/reglas-password";
import { passwordSegura } from "@/utils/password";

const correoValido = (correo: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);

// CREAR CUENTA: nombre, correo y contraseña. El backend envía un código al correo
// y esta pantalla lleva a "Confirma tu correo".
// Los campos se revisan mientras se escribe: el correo al salir del campo (para no regañar a mitad
// de escribirlo) y la contraseña con la lista de reglas, que se van marcando en verde
export default function RegistroScreen() {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [emailTocado, setEmailTocado] = useState(false); // ya salió del campo una vez
  const [password, setPassword] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [acepta, setAcepta] = useState(false); // mayor de 18 y términos: empieza sin marcar
  const [faltaAceptar, setFaltaAceptar] = useState(false); // intentó crear la cuenta sin marcarla
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const confirmarRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const correo = email.trim().toLowerCase();
  const errorCorreo = emailTocado && correo !== "" && !correoValido(correo) ? "Revisa el correo, debe ser como nombre@gmail.com" : "";
  const noCoinciden = confirmar.length > 0 && confirmar !== password;

  const crear = async () => {
    if (!nombre.trim() || !correo || !password) return setError("Completa todos los campos.");
    if (!correoValido(correo)) { setEmailTocado(true); return setError("El correo no es válido."); }
    if (!passwordSegura(password)) return setError("A la contraseña le falta cumplir alguna regla.");
    if (password !== confirmar) return setError("Las contraseñas no coinciden.");
    if (!acepta) {
      setFaltaAceptar(true);
      return setError("Para crear la cuenta, confirma que eres mayor de 18 años y aceptas los términos.");
    }

    setError("");
    setCargando(true);
    try {
      const { status, data } = await apiPublica<{ message?: string }>("/api/auth/registro", {
        nombre: nombre.trim(),
        email: correo,
        password,
        aceptaTerminos: acepta, // el servidor guarda la fecha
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
    <PantallaAcceso titulo="Crear cuenta" subtitulo="Lleva tus préstamos en orden desde hoy" volver cargando={cargando}>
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
        onBlur={() => setEmailTocado(true)}
        conError={errorCorreo !== ""}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        returnKeyType="next"
        maxLength={150}
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <AvisoCampo texto={errorCorreo} />
      <Campo
        ref={passwordRef}
        etiqueta="Contraseña"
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
        conError={noCoinciden}
        textContentType="newPassword"
        autoComplete="new-password"
        returnKeyType="go"
        onSubmitEditing={crear}
      />
      <ReglasPassword password={password} confirmar={confirmar} />

      <MensajeError texto={error} />
      <Separador />

      <CasillaLegal
        marcada={acepta}
        onCambio={(marcada) => { setAcepta(marcada); setFaltaAceptar(false); setError(""); }}
        conError={faltaAceptar}
      />
      <BotonPrincipal texto="Crear cuenta" onPress={crear} cargando={cargando} />
      <Enlace previo="¿Ya tienes cuenta?" texto="Ingresar" onPress={() => router.back()} />
    </PantallaAcceso>
  );
}
