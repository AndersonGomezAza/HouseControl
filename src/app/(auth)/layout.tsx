/**
 * Layout del grupo de rutas de autenticación (`/login`, `/register`).
 * Deliberadamente NO usa `AppShell` — son pantallas de pantalla completa,
 * fuera de la navegación de la app (ver PROYECTO.md §3.4).
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
