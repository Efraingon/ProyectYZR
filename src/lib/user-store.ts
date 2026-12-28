/**
 * Almacén de usuarios.
 *
 * - En local: persiste en `./.data/users.json` (directorio escribible).
 * - En Vercel/serverless: el directorio del proyecto es de **solo lectura**, así
 *   que se usa `/tmp` (escribible por instancia) y se mantiene una copia en
 *   memoria como último recurso.
 *
 * Regla clave: **ninguna operación de almacenamiento lanza excepciones**. El
 * almacén degrada (memoria) en lugar de provocar un 500 en las Server Actions.
 *
 * Limitación serverless: `/tmp` es efímero (por instancia de lambda). Los
 * usuarios sembrados (demo/admin) se regeneran en cada arranque en frío; los
 * usuarios creados en tiempo de ejecución solo viven mientras la instancia esté
 * caliente. Para persistencia real multi-instancia hay que conectar una base de
 * datos (Supabase restaurado, Vercel KV/Blob/Postgres, etc.).
 */

import { promises as fs } from "fs";
import path from "path";
import os from "os";
import { hashPassword } from "@/lib/password";

/**
 * Resuelve el directorio de datos según el entorno.
 * Vercel inyecta `process.env.VERCEL=1` y monta el proyecto como solo lectura.
 */
function resolveDataDir(): string {
  // Override explícito (tests / despliegues personalizados).
  if (process.env.USER_STORE_DATA_DIR) {
    return process.env.USER_STORE_DATA_DIR;
  }
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), "proyectyzr");
  }
  return path.join(process.cwd(), ".data");
}

const DATA_DIR = resolveDataDir();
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

/**
 * Caché en memoria: respaldo cuando el filesystem no es escribible (serverless)
 * y acelerador de lecturas repetidas dentro de la misma instancia.
 */
let memoryUsers: StoredUser[] | null = null;

/** Crea el directorio si hace falta. Devuelve si es escribible (nunca lanza). */
async function ensureDataDir(): Promise<boolean> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    return true;
  } catch {
    return false;
  }
}

/** Lee los usuarios: primero el archivo; si no existe/legible, la memoria. */
async function readUsers(): Promise<StoredUser[]> {
  try {
    const raw = await fs.readFile(USERS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      memoryUsers = parsed as StoredUser[];
      return memoryUsers;
    }
  } catch {
    // Sin archivo o ilegible -> se cae a la memoria
  }
  return memoryUsers ?? [];
}

/**
 * Escribe los usuarios. Siempre guarda la copia en memoria e intenta el archivo;
 * si el filesystem no es escribible, se queda solo en memoria (nunca lanza).
 */
async function writeUsers(users: StoredUser[]): Promise<void> {
  memoryUsers = users;
  const writable = await ensureDataDir();
  if (!writable) return;
  try {
    await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), "utf-8");
  } catch {
    // FS no escribible (serverless): se conserva únicamente en memoria
  }
}

/** Sembrar usuarios iniciales si el almacén está vacío. Nunca lanza. */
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
