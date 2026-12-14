// PUBLICAR UNA ACTUALIZACION DE LA APP (EAS Update), CON UN SOLO COMANDO
// Uso (desde la carpeta mobile):  npm run publicar -- "Mensaje de la actualización"
//
// - Pone la dirección del servidor de Railway. Sin ella, la actualización tomaría la IP del PC
//   de .env.local y la app de los usuarios dejaría de cargar.
// - Publica en los dos canales: "preview" (APK de la beta) y "production" (Play Store).
// - Solo llega a las apps con la misma versión (runtimeVersion): si se agregó un paquete nativo,
//   hace falta un build nuevo, no una actualización.
const { spawnSync } = require("child_process");

const URL_SERVIDOR = "https://capitalia-production.up.railway.app";
const CANALES = ["preview", "production"];

const mensaje = process.argv.slice(2).join(" ").trim();
if (!mensaje) {
  console.error('Falta el mensaje. Ejemplo: npm run publicar -- "Arregla el calendario"');
  process.exit(1);
}

for (const canal of CANALES) {
  console.log(`\nPublicando en el canal "${canal}"...`);
  const resultado = spawnSync(
    "npx",
    // Con shell: true la consola parte el texto por espacios: el mensaje va entre comillas
    ["eas-cli@latest", "update", "--channel", canal, "--environment", "preview", "--message", `"${mensaje.replace(/"/g, "'")}"`],
    { stdio: "inherit", shell: true, env: { ...process.env, EXPO_PUBLIC_API_URL: URL_SERVIDOR } }
  );
  if (resultado.status !== 0) {
    console.error(`\nFalló la publicación en "${canal}". Revisa el mensaje de arriba.`);
    process.exit(resultado.status ?? 1);
  }
}
console.log("\nListo: actualización publicada en preview y production.");
