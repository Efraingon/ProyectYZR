import "server-only";

import { createClient } from "@/lib/supabase/server";
import { storeGetUserById, storeListUsers } from "@/lib/user-store";

/** Datos seguros de usuario para el directorio (sin hash de contraseña). */
export interface DirectoryUser {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  email_verified: boolean;
  created_at: string;
  last_login: string | null;
}

function toDirectoryUser(u: {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  email_verified: boolean;
  created_at: string;
  last_login: string | null;
}): DirectoryUser {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    full_name: u.full_name,
    role: u.role,
    is_active: u.is_active,
    email_verified: u.email_verified,
    created_at: u.created_at,
    last_login: u.last_login,
  };
}

/**
 * Combina usuarios del archivo local (fallback) con Supabase,
 * sin duplicados por id. Usado por el directorio y el panel admin.
 */
export async function collectDirectoryUsers(): Promise<DirectoryUser[]> {
  const fileUsers = await storeListUsers();

  let supabaseUsers: DirectoryUser[] = [];
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("users")
      .select("id, username, email, full_name, role, is_active, email_verified, created_at, last_login")
      .order("created_at", { ascending: false });

    if (!error && data) {
      supabaseUsers = data as DirectoryUser[];
    }
  } catch {
    // Supabase no disponible - ignorar
  }

  const seen = new Set<string>();
  const combined: DirectoryUser[] = [];
  for (const u of [...fileUsers, ...supabaseUsers]) {
    if (!seen.has(u.id)) {
      seen.add(u.id);
      combined.push(toDirectoryUser(u));
    }
  }

  return combined;
}

/** Busca un usuario por id en archivo local y Supabase. */
export async function findDirectoryUser(id: string): Promise<DirectoryUser | null> {
  const fileUser = await storeGetUserById(id);
  if (fileUser) return toDirectoryUser(fileUser);

  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("users")
      .select("id, username, email, full_name, role, is_active, email_verified, created_at, last_login")
      .eq("id", id)
      .maybeSingle();

    if (!error && data) return toDirectoryUser(data as DirectoryUser);
  } catch {
    // Supabase no disponible - ignorar
  }

  return null;
}
