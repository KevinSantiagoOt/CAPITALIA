import { v2 as cloudinary } from "cloudinary"

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
})

// Las letras se suben como "authenticated": no se pueden abrir con un enlace normal,
// solo con enlaces firmados que genera el backend (ver urlFirmada)
//  - Fotos: resource_type "image" (permite miniaturas)
//  - PDF:   resource_type "raw" (Cloudinary bloquea los PDF como imagen en cuentas gratis)
export type TipoDocumento = "imagen" | "pdf"
const resourceType = (tipo: TipoDocumento) => (tipo === "pdf" ? "raw" : "image")

// SUBE UN ARCHIVO EN MEMORIA A CLOUDINARY CON EL public_id INDICADO
export const subirArchivo = (buffer: Buffer, publicId: string, tipo: TipoDocumento) =>
    new Promise<void>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                public_id: tipo === "pdf" ? `${publicId}.pdf` : publicId,
                resource_type: resourceType(tipo),
                type: "authenticated",
                overwrite: true,
            },
            (error) => (error ? reject(error) : resolve())
        )
        stream.end(buffer)
    })

// ENLACE PARA VER EL ARCHIVO, QUE CADUCA EN 1 HORA
// Es un enlace de descarga por API: si se comparte por error, deja de servir a la hora
// (un enlace firmado normal serviría para siempre). La app los pide de nuevo cada vez que
// abre el préstamo. También evita el bloqueo de la cuenta gratis a los PDF ("deny or ACL failure").
// Este tipo de enlace no aplica recortes, así que la miniatura de una foto es la foto completa
// (el celular la achica); para un PDF la app muestra un ícono
export const urlFirmada = (publicId: string, tipo: TipoDocumento, miniatura = false) => {
    if (tipo === "pdf" && miniatura) return null
    return cloudinary.utils.private_download_url(tipo === "pdf" ? `${publicId}.pdf` : publicId, "", {
        resource_type: resourceType(tipo),
        type: "authenticated",
        expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    })
}

// BORRA UN ARCHIVO DE CLOUDINARY (no falla si ya no existe)
export const borrarArchivo = async (publicId: string, tipo: TipoDocumento) => {
    await cloudinary.uploader.destroy(tipo === "pdf" ? `${publicId}.pdf` : publicId, {
        resource_type: resourceType(tipo),
        type: "authenticated",
        invalidate: true,
    })
}
