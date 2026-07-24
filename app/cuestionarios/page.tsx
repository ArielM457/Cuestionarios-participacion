import { redirect } from "next/navigation";

// La lista de cuestionarios para alumnas ahora vive en el home.
// Dejamos esta ruta redirigiendo por si algun link viejo apunta aqui.
export default function CuestionariosRedirect() {
  redirect("/");
}
