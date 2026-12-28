import { redirect } from "next/navigation";

/**
 * Sin Auth.js conectado todavía (ver PROYECTO.md tarea #3), no hay forma
 * real de decidir entre `/dashboard` y `/login` acá. Se deja apuntando al
 * dashboard, que es la pantalla que esta tarea sí construye por completo;
 * cuando se conecte la sesión real, este redirect debe decidir según si hay
 * sesión activa.
 */
export default function RootPage() {
  redirect("/dashboard");
}
