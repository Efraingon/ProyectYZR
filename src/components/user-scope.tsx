"use client";

import * as React from "react";

/**
 * Contexto con el id del usuario autenticado (session.sub) y un flag de si Redis
 * está configurado. Lo provee el layout raíz (servidor).
 *
 * - `userId`: aísla los datos por usuario (cada uno ve solo lo suyo).
 * - `redisEnabled`: habilita la sincronización servidor (Redis). Si es false, el
 *   cliente usa solo localStorage (sin llamadas de sincronización).
 */
interface UserScopeValue {
  userId: string | null;
  redisEnabled: boolean;
}

const UserScopeContext = React.createContext<UserScopeValue>({
  userId: null,
  redisEnabled: false,
});

export function UserScope({
  userId,
  redisEnabled,
  children,
}: {
  userId: string | null;
  redisEnabled: boolean;
  children: React.ReactNode;
}) {
  const value = React.useMemo(() => ({ userId, redisEnabled }), [userId, redisEnabled]);
  return <UserScopeContext.Provider value={value}>{children}</UserScopeContext.Provider>;
}

/** Id del usuario actual (o null). */
export function useCurrentUserId(): string | null {
  return React.useContext(UserScopeContext).userId;
}

/** true si Redis está configurado en el servidor (sincronización activa). */
export function useRedisEnabled(): boolean {
  return React.useContext(UserScopeContext).redisEnabled;
}
