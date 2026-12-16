// Iniciales para el círculo del deudor: "María López" -> "ML"
export const iniciales = (nombre: string) =>
  nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

// Para buscar sin importar tildes ni mayúsculas: "Maria" encuentra a "María López"
// (NFD separa cada tilde de su letra, y el rango \u0300-\u036f son esas tildes sueltas)
const normalizar = (texto: string) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// El mismo nombre aunque cambien tildes, mayúsculas o espacios de más
export const mismoNombre = (a: string, b: string) =>
  normalizar(a).replace(/\s+/g, " ") === normalizar(b).replace(/\s+/g, " ");

export const coincide = (texto: string, busqueda: string) => normalizar(texto).includes(normalizar(busqueda));
