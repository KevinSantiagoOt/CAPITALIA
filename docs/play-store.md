# Capitalia en la Google Play Store

Guía preparada el 14 dic 2026 para publicar Capitalia. Los textos están listos para copiar y pegar.

## 0. Antes de empezar (requisitos)

- [ ] Página web publicada en **capitaliaapp.com** (carpeta `web/`), con:
  - Política de privacidad: `https://capitaliaapp.com/privacidad.html`
  - Eliminar cuenta: `https://capitaliaapp.com/eliminar-cuenta.html`
- [ ] Backend con registro, recuperar contraseña y eliminar cuenta (ya está en Railway).
- [ ] Una **cuenta de prueba para los revisores de Google** (ver punto 5).

## 1. Crear la cuenta de desarrollador

1. Entra a https://play.google.com/console con el Gmail de Capitalia.
2. Tipo de cuenta: **Personal** (la de empresa pide número D-U-N-S).
3. Paga los **25 USD** (una sola vez) y verifica tu identidad con tu documento. Puede tardar unos días.
4. Google pide verificar también un **celular Android** con la app de Play Console.

**Importante (cuentas personales nuevas):** antes de publicar al público, la app debe estar en **prueba cerrada con al menos 12 personas durante 14 días seguidos**. Después de eso Google deja pedir el acceso a producción.

## 2. Generar la app para la tienda (AAB)

Desde la carpeta `mobile`:

```
npx eas-cli@latest build -p android --profile production
```

- Genera un **.aab** (el formato que pide la tienda), no un APK.
- El número de versión interno (versionCode) sube solo en cada build (`autoIncrement`).
- La primera vez, sube el .aab a mano en Play Console (Prueba cerrada, Crear versión). Después se puede subir con `npx eas-cli@latest submit -p android --profile production`.
- **Play App Signing:** Google firma la app con su propia llave. Por eso **la versión de la tienda no se instala encima del APK de la beta**: tu papá tendrá que desinstalar el APK e instalar desde la tienda (sus datos están en el servidor; solo vuelve a iniciar sesión).

Las actualizaciones sin reinstalar siguen funcionando: `npm run publicar -- "mensaje"` publica en el canal `preview` (APK) y en `production` (tienda).

## 3. Ficha de la tienda (textos)

**Nombre de la app** (máx. 30): `Capitalia`

**Descripción breve** (máx. 80):
> Lleva en orden tus préstamos personales: cuotas, abonos, letras y recordatorios.

**Descripción completa** (máx. 4000):
> Capitalia es la forma sencilla de llevar el registro de los préstamos personales que haces a familiares, amigos o conocidos.
>
> Con Capitalia puedes:
> • Registrar a tus deudores y sus préstamos, con o sin interés.
> • Ver las cuotas de interés de cada mes: cuáles están vencidas, cuáles vencen hoy y cuánto te falta por cobrar.
> • Anotar los abonos de los préstamos sin interés y ver cuánto te deben todavía.
> • Marcar cada pago con la fecha real en que te pagaron.
> • Guardar la foto o el PDF de las letras firmadas, de forma privada.
> • Recibir recordatorios el día antes y el día que vence cada cuota, y cuando termina un plazo.
> • Ver en un vistazo cuánto capital tienes prestado y cuánto interés llevas cobrado en el mes.
> • Usar la app en modo claro u oscuro.
>
> Tu información es privada: cada cuenta solo ve sus propios deudores y préstamos, las letras se guardan como archivos privados y la conexión va cifrada. Sin publicidad.
>
> Capitalia no presta dinero ni intermedia préstamos: es una herramienta para que quien presta lleve sus propias cuentas.

**Categoría:** Finanzas. **Correo de contacto:** soporte@capitaliaapp.com. **Sitio web:** https://capitaliaapp.com

**Gráficos que pide Google:**
- Ícono 512 x 512 (sale de `mobile/assets/images/icon.png`, que es de 1024: se puede reducir).
- Gráfico de funciones 1024 x 500 (una imagen horizontal con el logo y una frase).
- Mínimo 2 capturas de pantalla del celular (recomiendo: Inicio, Préstamos, Detalle de un préstamo, Recordatorios). **Usar datos de ejemplo, nunca datos reales de deudores.**

## 4. Formularios de "Contenido de la app"

**Política de privacidad:** `https://capitaliaapp.com/privacidad.html`

**Anuncios:** No contiene anuncios.

**Acceso a la app:** Requiere iniciar sesión, dar la cuenta de prueba (punto 5).

**Clasificación de contenido:** Categoría "Utilidad, productividad, comunicación u otro". No tiene violencia, contenido sexual, apuestas, compras ni interacción entre usuarios. Resultado esperado: apta para todos (PEGI 3 / Para todos).

**Público objetivo:** 18 años o más.

**Apps financieras (declaración de funciones financieras):** marcar que la app **no ofrece préstamos personales** ni otros servicios financieros regulados. Si pregunta, explicar: *"Capitalia es una herramienta de registro: el usuario anota los préstamos que él mismo hace a terceros. La app no otorga, intermedia ni cobra préstamos, ni procesa pagos."*

**Seguridad de los datos** (respuestas según cómo funciona hoy la app):
- ¿Recopila o comparte datos? **Sí recopila, no comparte** (los proveedores que procesan datos por nosotros no cuentan como "compartir").
- ¿Los datos van cifrados en tránsito? **Sí.**
- ¿El usuario puede pedir que se borren? **Sí** (en la app y en `https://capitaliaapp.com/eliminar-cuenta.html`).
- Datos recopilados:
  - **Información personal: nombre, correo electrónico** → Funcionalidad de la app y gestión de la cuenta. Obligatorio.
  - **Información financiera: "Otra información financiera"** (préstamos, cuotas, abonos que registra el usuario) → Funcionalidad de la app. Obligatorio.
  - **Fotos y archivos** (letras que el usuario adjunta) → Funcionalidad de la app. Opcional.
  - **Información personal: "Otra información"** (datos de los deudores: nombre, cédula, teléfono, dirección que registra el usuario) → Funcionalidad de la app.
- No se recopila: ubicación, contactos, historial, identificadores de publicidad ni datos de uso o analítica.

**Eliminación de la cuenta:** `https://capitaliaapp.com/eliminar-cuenta.html`

## 5. Cuenta de prueba para los revisores

Google entra a la app para revisarla. Crear una cuenta con datos de ejemplo:

1. En Cloudflare: capitaliaapp.com, Email, Email Routing, crear la dirección `revision` que reenvíe a appcalitalia@gmail.com.
2. Correr `docs/cuenta-revision.js` (instrucciones al principio del archivo): `registrar`, `verificar <código que llega al Gmail>` y `poblar` (3 deudores inventados, cuotas pagadas y vencidas, un préstamo sin interés con abono). La contraseña queda en `docs/revision-clave.txt`.
3. Poner el correo y la contraseña en Play Console (Acceso a la app).

## 6. Prueba cerrada (12 personas, 14 días)

1. Play Console: Prueba, Prueba cerrada, Crear canal (por ejemplo "Familia y amigos").
2. Agregar los correos de Gmail de los 12 o más testers (deben usar esa cuenta de Google en su Android).
3. Subir el .aab y enviar a revisión.
4. Compartir el enlace de inscripción con los testers. **Cada uno debe aceptar e instalar, y quedarse los 14 días.**
5. Pedirles que, si un correo de Capitalia les llega a spam, lo marquen como "No es spam" (ayuda a la reputación del dominio).
6. Al cumplir 14 días: Play Console, Panel, "Solicitar acceso a producción". Google hace unas preguntas sobre la prueba.
