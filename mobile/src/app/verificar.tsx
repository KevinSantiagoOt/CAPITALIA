import { useState, useEffect } from "react";
import { useLocalSearchParams } from "expo-router";
import { apiPublica, iniciarSesion, Sesion } from "@/services/api";
import { PantallaAcceso, Campo, MensajeError, MensajeInfo, BotonPrincipal, Enlace, Separador } from "@/components/acceso";

const ESPERA_REENVIO = 60; // segundos: el backend no envía otro código antes

// CONFIRMA TU CORREO: el código de 6 dígitos que llegó al crear la cuenta.
// Al escribirlo bien, la cuenta queda activa y entra directo a la app
export default function VerificarScreen() {
  const { email } = useLocalSearchParams<{ email: string }>();
  const [codigo, setCodigo] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [espera, setEspera] = useState(ESPERA_REENVIO);

  // Cuenta regresiva para poder pedir otro código
  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera(espera - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const confirmar = async () => {
    if (codigo.length !== 6) return setError("Escribe los 6 números del código.");
    setError("");
    setCargando(true);
    try {
      const { status, data } = await apiPublica<Sesion & { message?: string }>("/api/auth/verificar", { email, codigo });
      if (status !== 200) throw new Error(data.message || "El código no es correcto.");
      await iniciarSesion(data, "/bienvenida"); // cuenta nueva: primero la guía
    } catch (e) {
      setError(e instanceof Error ? e.message : "El código no es correcto.");
    } finally {
      setCargando(false);
    }
  };

  const reenviar = async () => {
    setError("");
    try {
      const { data } = await apiPublica<{ message?: string }>("/api/auth/reenviar-codigo", { email, tipo: "verificar" });
      setInfo(data.message || "Te enviamos otro código.");
      setEspera(ESPERA_REENVIO);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo enviar el código.");
    }
  };

  return (
    <PantallaAcceso titulo="Confirma tu correo" subtitulo={`Escribe el código de 6 números que enviamos a ${email}`} volver cargando={cargando}>
      <Campo
        etiqueta="Código"
        placeholder="000000"
        value={codigo}
        onChangeText={(t) => { setCodigo(t.replace(/\D/g, "").slice(0, 6)); setError(""); }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        conError={error !== ""}
        style={{ fontSize: 24, letterSpacing: 8, textAlign: "center" }}
        returnKeyType="go"
        onSubmitEditing={confirmar}
      />

      <MensajeError texto={error} />
      <MensajeInfo texto={info} />

      <Enlace
        texto={espera > 0 ? `Pedir otro código en ${espera} s` : "Pedir otro código"}
        deshabilitado={espera > 0}
        onPress={reenviar}
      />
      <Separador />

      <BotonPrincipal texto="Confirmar" onPress={confirmar} cargando={cargando} />
    </PantallaAcceso>
  );
}
