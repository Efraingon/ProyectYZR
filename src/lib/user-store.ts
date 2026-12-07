/**
 * Almacén de usuarios persistente en archivo (servidor).
 * Compartido entre todos los navegadores (a diferencia de cookies).
 * Fallback cuando Supabase no está disponible.
 */

import { promises as fs } from "fs";
import path from "path";
import { hashPassword } from "@/lib/password";

const DATA_DIR = path.join(process.cwd(), ".data");
const USERS_FILE = path.join(DATA_DIR, "users.json");

export interface StoredUser {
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

async function ensureDataDir(): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch {
    // Ya existe
  }
}

async function readUsers(): Promise<StoredUser[]> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(USERS_FILE, "utf-8");
    const users = JSON.parse(raw);
    return Array.isArray(users) ? users : [];
  } catch {
    return [];
  }
}

async function writeUsers(users: StoredUser[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), "utf-8");
}

/** Sembrar usuarios iniciales si el archivo está vacío. */
export async function seedUsersIfEmpty(): Promise<void> {
  const users = await readUsers();
  if (users.length > 0) return;

  const demoHash = await hashPassword("proyectyzr2026");
  const efrainHash = await hashPassword("admin2026");

  const seeded: StoredUser[] = [
    {
      id: "00000000-0000-0000-0000-000000000000",
      username: "demo",
      email: "demo@proyectos.com",
      password_hash: demoHash,
      full_name: "Usuario Demo",
      role: "demo",
      is_active: true,
      email_verified: true,
      created_at: new Date().toISOString(),
      last_login: null,
      failed_login_attempts: 0,
      locked_until: null,
    },
    {
      id: "11111111-1111-1111-1111-111111111111",
      username: "efraingon",
      email: "efraingon@proyectyzr.com",
      password_hash: efrainHash,
      full_name: "Efraingon",
      role: "admin",
      is_active: true,
      email_verified: true,
      created_at: new Date().toISOString(),
      last_login: null,
      failed_login_attempts: 0,
      locked_until: null,
    },
  ];

  await writeUsers(seeded);
}

export async function storeGetUserByUsername(username: string): Promise<StoredUser | null> {
  await seedUsersIfEmpty();
  const users = await readUsers();
  return users.find((u) => u.username === username) ?? null;
}

export async function storeGetUserByEmail(email: string): Promise<StoredUser | null> {
  await seedUsersIfEmpty();
  const users = await readUsers();
  return users.find((u) => u.email === email) ?? null;
}

export async function storeGetUserById(id: string): Promise<StoredUser | null> {
  await seedUsersIfEmpty();
  const users = await readUsers();
  return users.find((u) => u.id === id) ?? null;
}

export async function storeCreateUser(data: {
  username: string;
  email: string;
  password: string;
  full_name: string;
  role?: "user" | "admin" | "demo";
}): Promise<StoredUser> {
  await seedUsersIfEmpty();
  const users = await readUsers();

  const password_hash = await hashPassword(data.password);
  const newUser: StoredUser = {
    id: crypto.randomUUID(),
    username: data.username,
    email: data.email,
    password_hash,
    full_name: data.full_name,
    role: data.role ?? "user",
    is_active: true,
    email_verified: false,
    created_at: new Date().toISOString(),
    last_login: null,
    failed_login_attempts: 0,
    locked_until: null,
  };

  users.push(newUser);
  await writeUsers(users);
  return newUser;
}

export async function storeUpdateUser(
  id: string,
  updates: Partial<Pick<StoredUser, "password_hash" | "full_name" | "email" | "failed_login_attempts" | "locked_until" | "last_login" | "email_verified" | "role" | "is_active" | "username">>
): Promise<boolean> {
  await seedUsersIfEmpty();
  const users = await readUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) return false;

  users[idx] = { ...users[idx], ...updates };
  await writeUsers(users);
  return true;
}

export async function storeListUsers(): Promise<StoredUser[]> {
  await seedUsersIfEmpty();
  return readUsers();
}

export async function storeDeleteUser(id: string): Promise<boolean> {
  await seedUsersIfEmpty();
  const users = await readUsers();
  const filtered = users.filter((u) => u.id !== id);
  if (filtered.length === users.length) return false;
  await writeUsers(filtered);
  return true;
}
