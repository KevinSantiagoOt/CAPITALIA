import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/services/api";
import DeudorForm from "@/components/deudor-form";

// Se abre desde la pestaña Deudores (al guardar vuelve atrás) o desde "Crear deudor" del
// formulario de préstamo (?luego=prestamo): al guardar sigue al préstamo con este deudor ya elegido
export default function NuevoDeudorScreen() {
  const { luego } = useLocalSearchParams<{ luego?: string }>();

  return (
    <DeudorForm
      titulo="Nuevo deudor"
      textoBoton={luego === "prestamo" ? "Guardar y seguir al préstamo" : "Guardar deudor"}
      onGuardar={async (datos) => {
        const creado = await api<{ id: string }>("/api/deudores", { method: "POST", body: datos });
        if (luego === "prestamo") {
          router.replace({
            pathname: "/prestamo/nuevo",
            params: { deudorNuevoId: creado.id, deudorNuevoNombre: datos.nombre },
          });
        } else {
          router.back();
        }
      }}
    />
  );
}
