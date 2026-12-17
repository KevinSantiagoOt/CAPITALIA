import { StyleSheet } from "react-native";
import { Colores } from "./colores";
import { ANCHO_FORM, columna } from "./ancho";

// ESTILOS COMUNES DE LOS FORMULARIOS (deudor, préstamo, perfil, contraseña)
// Van dentro de <Pantalla>: arriba "Cancelar" y el título, y debajo el formulario
// (el ScrollView lleva style={styles.contenido})
export const crearEstilosFormulario = (c: Colores) =>
  StyleSheet.create({
    header: {
      ...columna(ANCHO_FORM),
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 12,
    },
    cancelar: { color: c.textoSecundario, fontSize: 16, width: 70 },
    titulo: { fontSize: 17, fontWeight: "bold", color: c.texto },
    contenido: { flex: 1 },
    form: { ...columna(ANCHO_FORM), paddingHorizontal: 20, paddingTop: 8, paddingBottom: 40 },
    label: { fontSize: 14, fontWeight: "600", color: c.textoSecundario, marginBottom: 8, marginTop: 16 },
    input: {
      backgroundColor: c.tarjeta,
      color: c.texto,
      borderWidth: 1,
      borderColor: c.borde,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 15,
      fontSize: 16,
    },
    inputError: { borderColor: c.peligro },
    inputFijo: { backgroundColor: c.inputFijo },
    ayuda: { fontSize: 13, color: c.textoSecundario, marginTop: 6 },
    boton: { backgroundColor: c.primario, borderRadius: 14, paddingVertical: 18, alignItems: "center", marginTop: 32 },
    botonTexto: { color: c.sobrePrimario, fontSize: 17, fontWeight: "600" },
  });
