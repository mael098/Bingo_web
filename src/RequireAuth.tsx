import { Navigate, Outlet } from "react-router-dom";

export default function RequireAuth() {
  const sessionStr = localStorage.getItem("session");

  if (!sessionStr) {
    // No se encontró la sesión, redirigir al login
    return <Navigate to="/login" replace />;
  }

  try {
    const session = JSON.parse(sessionStr);
    const now = new Date();

    if (now.getTime() > session.expiry) {
      // La sesión ha expirado
      localStorage.removeItem("session");
      return <Navigate to="/login" replace />;
    }

    // La sesión es válida
    return <Outlet />;
  } catch (error) {
    // Error al parsear la sesión, tratar como inválida
    localStorage.removeItem("session");
    return <Navigate to="/login" replace />;
  }
}