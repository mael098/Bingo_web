export interface Session {
  jwt: string;
  userId: string | number;
  expiry: number;
}

export function clearSession() {
  localStorage.removeItem("session");
}

export function isUserId(value: unknown): value is Session["userId"] {
  return (typeof value === "string" && value.trim().length > 0) ||
    (typeof value === "number" && Number.isFinite(value));
}

export function saveSession(jwt: string, userId: Session["userId"]) {
  const session: Session = {
    jwt,
    userId,
    expiry: Date.now() + 3 * 60 * 60 * 1000,
  };
  localStorage.setItem("session", JSON.stringify(session));
}

// Recupera el token y el ID también después de recargar la página.
export function getSession(): Session | null {
  const stored = localStorage.getItem("session");
  if (!stored) return null;

  try {
    const session = JSON.parse(stored);
    if (
      session &&
      typeof session.jwt === "string" && session.jwt.trim().length > 0 &&
      isUserId(session.userId) &&
      typeof session.expiry === "number" && Number.isFinite(session.expiry) &&
      Date.now() < session.expiry
    ) {
      return session;
    }
  } catch {
    // Una sesión dañada requiere iniciar sesión nuevamente.
  }

  clearSession();
  return null;
}
