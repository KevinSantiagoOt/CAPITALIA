import React, { useState, useRef, useEffect } from 'react';
import { TextInput } from 'react-native';
import { router } from 'expo-router';
import { apiPublica, iniciarSesion, Sesion } from '@/services/api';
import { marcarPantallaLista } from '@/utils/entrada';
import { PantallaAcceso, Campo, MensajeError, BotonPrincipal, Enlace, Separador } from '@/components/acceso';

// Sigue el modo claro u oscuro elegido en Ajustes (o el del celular)
export default function PantallaInicio(){
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null)

  useEffect(marcarPantallaLista, []) // la animación de entrada ya puede abrirse

  const handleLogin = async () => {
    // VERIFICACION DE DATOS COMPLETOS
    if (!email.trim() || !password) {
      setError('Escribe tu correo y tu contraseña.')
      return
    }
    setError('')
    setLoading(true)

    try{
      const { status, data } = await apiPublica<Sesion & { message?: string; codigo?: string }>('/api/auth/login', { email, password })

      // SI LOS DATOS SON INCORRECTOS EN EL LOGIN
      if (status === 401) {
        throw new Error('El correo o la contraseña no son correctos. Revísalos e intenta de nuevo.')
      }
      // Cuenta creada pero sin confirmar el correo: el backend ya reenvió el código
      if (status === 403 && data.codigo === 'CORREO_NO_VERIFICADO') {
        router.push({ pathname: '/verificar', params: { email: email.trim().toLowerCase() } })
        return
      }
      if (status !== 200) {
        throw new Error(data.message || 'Error en la autenticación')
      }

      // GUARDAMOS LOS DATOS DE INICIO DE SESION Y ENTRAMOS
      await iniciarSesion(data)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Ocurrió un error inesperado')
    } finally {
      setLoading(false)
    }
  }

  // DISEÑO DE LA PANTALLA DE INICIO DE SESION
  return (
    <PantallaAcceso titulo="Bienvenido a Capitalia" subtitulo="Tus préstamos, claros y al día" cargando={loading}>
      <Campo
        etiqueta="Correo"
        placeholder="tucorreo@ejemplo.com"
        value={email}
        onChangeText={(texto) => { setEmail(texto); setError('') }}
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
        conError={error !== ''}
        placeholder="Tu contraseña"
        value={password}
        onChangeText={(texto) => { setPassword(texto); setError('') }}
        textContentType="password"
        autoComplete="password"
        returnKeyType="go"
        onSubmitEditing={handleLogin}
      />

      <MensajeError texto={error} />

      <Enlace
        texto="¿Olvidaste tu contraseña?"
        alinear="flex-end"
        onPress={() => router.push({ pathname: '/recuperar', params: { email: email.trim().toLowerCase() } })}
      />

      {/* Empuja el botón hacia abajo de la pantalla */}
      <Separador />

      <BotonPrincipal texto="Ingresar" onPress={handleLogin} cargando={loading} />
      <Enlace previo="¿No tienes cuenta?" texto="Crear cuenta" onPress={() => router.push('/registro')} />
    </PantallaAcceso>
  );
}
