"use client";

import * as React from "react";

/**
 * Contexto con el id del usuario autenticado (session.sub) o null si no hay sesión.
 * Lo provee el layout raíz (servidor) y lo consumen los stores/client components
 * para aislar los datos por usuario (cada usuario ve solo lo suyo).
 */
const UserScopeContext = React.createContext<string | null>(null);

export function UserScope({ userId, children }: { userId: string | null; children: React.ReactNode }) {
  return <UserScopeContext.Provider value={userId}>{children}</UserScopeContext.Provider>;
}

/** Id del usuario actual (o null). Úsalo para leer/escribir datos por usuario. */
export function useCurrentUserId(): string | null {
  return React.useContext(UserScopeContext);
}
