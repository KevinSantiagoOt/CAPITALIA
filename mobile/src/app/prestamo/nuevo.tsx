import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/services/api";
import PrestamoForm from "@/components/prestamo-form";

// Se abre de tres formas:
//  - Desde la pestaña Préstamos: sin parámetros, hay que elegir el deudor
//  - Desde el detalle de un deudor: con { deudorId, deudorNombre }, el deudor ya viene fijo
//  - Después de "Crear deudor" en el selector: con { deudorNuevoId, deudorNuevoNombre }, el deudor
//    recién creado viene elegido (se puede cambiar) y baja el aviso "Deudor guardado"
export default function NuevoPrestamoScreen() {
  const params = useLocalSearchParams<{
    deudorId?: string;
    deudorNombre?: string;
    deudorNuevoId?: string;
    deudorNuevoNombre?: string;
  }>();
  const deudorFijo = params.deudorId ? { id: params.deudorId, nombre: params.deudorNombre ?? "" } : undefined;
  const deudorNuevo = params.deudorNuevoId ? { id: params.deudorNuevoId, nombre: params.deudorNuevoNombre ?? "" } : undefined;

  return (
    <PrestamoForm
      titulo="Nuevo préstamo"
      textoBoton="Guardar préstamo"
      deudorFijo={deudorFijo}
      deudorInicial={deudorNuevo}
      aviso={deudorNuevo ? "Deudor guardado" : undefined}
      // Reemplaza esta pantalla por "Nuevo deudor"; al guardarlo, esa pantalla vuelve aquí
      // con el deudor elegido. Así no quedan dos formularios de préstamo apilados
      onCrearDeudor={deudorFijo ? undefined : () => router.replace({ pathname: "/deudor/nuevo", params: { luego: "prestamo" } })}
      onGuardar={async (datos) => {
        const respuesta = await api<{ id: string }>("/api/prestamos", { method: "POST", body: datos });
        // Reemplaza esta pantalla por el detalle: al darle atrás no vuelve al formulario
        router.replace(`/prestamo/${respuesta.id}`);
      }}
    />
  );
}
