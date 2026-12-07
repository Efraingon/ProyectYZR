/**
 * Almacén de usuarios con fallback a cookies.
 * Usa Supabase como primario; si falla (tabla no existe), usa cookies.
 * Cookies: ~4KB por cookie, suficiente para ~15 usuarios demo.
 */

import { cookies } from "next/headers";

const USERS_COOKIE = "pyzr_users";

export interface FallbackUser {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: "user" | "admin" | "demo";
  is_active: boolean;
  email_verified: boolean;
  created_at: string;
  last_login: string | null;
  failed_login_attempts: number;
  locked_until: string | null;
}

function parseUsersCookie(raw: string | undefined): FallbackUser[] {
  if (!raw) return [];
  try {
    const decoded = decodeURIComponent(raw);
    const users = JSON.parse(decoded);
    return Array.isArray(users) ? users : [];
  } catch {
    return [];
  }
}

async function writeUsersCookie(users: FallbackUser[]): Promise<void> {
  const store = await cookies();
  const encoded = encodeURIComponent(JSON.stringify(users));
  store.set(USERS_COOKIE, encoded, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365, // 1 año
  });
}

export async function fallbackGetUserByUsername(username: string): Promise<FallbackUser | null> {
  const store = await cookies();
  const users = parseUsersCookie(store.get(USERS_COOKIE)?.value);
  return users.find((u) => u.username === username) ?? null;
}

export async function fallbackGetUserByEmail(email: string): Promise<FallbackUser | null> {
  const store = await cookies();
  const users = parseUsersCookie(store.get(USERS_COOKIE)?.value);
  return users.find((u) => u.email === email) ?? null;
}

export async function fallbackGetUserById(id: string): Promise<FallbackUser | null> {
  const store = await cookies();
  const users = parseUsersCookie(store.get(USERS_COOKIE)?.value);
  return users.find((u) => u.id === id) ?? null;
}

export async function fallbackCreateUser(data: {
  username: string;
  email: string;
  password_hash: string;
  full_name: string;
}): Promise<FallbackUser> {
  const store = await cookies();
  const users = parseUsersCookie(store.get(USERS_COOKIE)?.value);

  const newUser: FallbackUser = {
    id: crypto.randomUUID(),
    username: data.username,
    email: data.email,
    password_hash: data.password_hash,
    full_name: data.full_name,
    role: "user",
    is_active: true,
    email_verified: false,
    created_at: new Date().toISOString(),
    last_login: null,
    failed_login_attempts: 0,
    locked_until: null,
  };

  users.push(newUser);
  await writeUsersCookie(users);
  return newUser;
}

export async function fallbackUpdateUser(
  id: string,
  updates: Partial<Pick<FallbackUser, "password_hash" | "full_name" | "email" | "failed_login_attempts" | "locked_until" | "last_login" | "email_verified" | "role" | "is_active">>
): Promise<boolean> {
  const store = await cookies();
  const users = parseUsersCookie(store.get(USERS_COOKIE)?.value);
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) return false;

  users[idx] = { ...users[idx], ...updates };
  await writeUsersCookie(users);
  return true;
}

export async function fallbackListUsers(): Promise<FallbackUser[]> {
  const store = await cookies();
  return parseUsersCookie(store.get(USERS_COOKIE)?.value);
}

export async function fallbackDeleteUser(id: string): Promise<boolean> {
  const store = await cookies();
  const users = parseUsersCookie(store.get(USERS_COOKIE)?.value);
  const filtered = users.filter((u) => u.id !== id);
  if (filtered.length === users.length) return false;
  await writeUsersCookie(filtered);
  return true;
}
