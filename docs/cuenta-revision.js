// Cuenta de prueba para los revisores de Google Play, en producción.
// Uso (desde la raíz del repo, con Node 18+):
//   node docs/cuenta-revision.js registrar        -> envía el código a revision@capitaliaapp.com
//   node docs/cuenta-revision.js verificar 123456 -> confirma la cuenta
//   node docs/cuenta-revision.js poblar           -> crea deudores y préstamos inventados
// Antes: crear revision@capitaliaapp.com en Cloudflare Email Routing (reenvía al Gmail de Capitalia),
// o el correo del código rebota y baja la reputación del dominio.
// La contraseña se genera la primera vez y se guarda en docs/revision-clave.txt (no se sube a GitHub):
// es la que va en Play Console, Acceso a la app.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const API = "https://capitalia-production.up.railway.app/api";
const EMAIL = "revision@capitaliaapp.com";
const ARCHIVO = path.join(__dirname, "revision-clave.txt");

if (!fs.existsSync(ARCHIVO)) {
  // Fácil de escribir a mano para el revisor, pero larga
  const clave = "Revision-" + crypto.randomBytes(6).toString("base64url").replace(/[-_]/g, "x");
  fs.writeFileSync(ARCHIVO, clave);
}
const PASSWORD = fs.readFileSync(ARCHIVO, "utf8").trim();

async function pedir(ruta, { method = "GET", body, token } = {}) {
  const r = await fetch(API + ruta, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${ruta} -> ${r.status} ${JSON.stringify(datos)}`);
  return datos;
}

// "AAAA-MM-DD" de hace n meses (día 5 para que no se mueva por meses cortos)
const haceMeses = (n) => {
  const d = new Date();
  d.setUTCDate(5);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d.toISOString().slice(0, 10);
};

async function main() {
  const [accion, codigo] = process.argv.slice(2);
  if (accion === "registrar") {
    console.log(await pedir("/auth/registro", { method: "POST", body: { nombre: "Revisión Google", email: EMAIL, password: PASSWORD } }));
  } else if (accion === "verificar") {
    const r = await pedir("/auth/verificar", { method: "POST", body: { email: EMAIL, codigo } });
    console.log("verificada:", Boolean(r.token));
  } else if (accion === "poblar") {
    const { token } = await pedir("/auth/login", { method: "POST", body: { email: EMAIL, password: PASSWORD } });
    const existentes = await pedir("/alldeudores/x", { token });
    if (existentes.length > 0) return console.log("Ya tiene datos, no se repite.");

    const deudor = (nombre, cedula, telefono, direccion) =>
      pedir("/deudores", { method: "POST", token, body: { nombre, cedula, telefono, direccion } });
    const prestamo = (deudorId, montoCapital, tasaInteres, fechaInicio, fechaFinPlazo = null) =>
      pedir("/prestamos", { method: "POST", token, body: { deudorId, montoCapital, tasaInteres, fechaInicio, fechaFinPlazo } });

    // Datos inventados
    const d1 = await deudor("Juan Ejemplo", "1000000001", "3000000001", "Calle 1 # 2-3");
    const d2 = await deudor("María Prueba", "1000000002", "3000000002", "Carrera 4 # 5-6");
    const d3 = await deudor("Andrés Demo", "1000000003", "3000000003", "");

    const p1 = await prestamo(d1.id, 2000000, 5, haceMeses(4));
    await prestamo(d2.id, 5000000, 3, haceMeses(2), haceMeses(-10));
    const p3 = await prestamo(d3.id, 800000, 0, haceMeses(1));

    // Juan pagó las dos primeras cuotas; las demás quedan vencidas o por cobrar
    const detalle = await pedir(`/prestamos/${p1.id}`, { token });
    const cuotas = [...detalle.cuotas].sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento));
    for (const c of cuotas.slice(0, 2)) {
      await pedir(`/cuotas/${c.id}`, { method: "PUT", token, body: { pagado: true, fechaPago: c.fechaVencimiento.slice(0, 10) } });
    }
    // Andrés ya abonó una parte del préstamo sin interés
    await pedir(`/prestamos/${p3.id}/abonos`, { method: "POST", token, body: { monto: 200000, fecha: new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10) } }); // hoy en Colombia

    const lista = await pedir("/alldeudores/x", { token });
    console.log("Deudores:", lista.map((d) => `${d.nombre} (${d.prestamos.length} préstamo)`).join(", "));
  } else {
    console.log("Uso: node docs/cuenta-revision.js registrar | verificar <codigo> | poblar");
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
