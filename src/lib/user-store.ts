/**
 * Almacén de usuarios con backend seleccionable y degradación segura.
 *
 * Orden de preferencia:
 *  1. **Upstash Redis** (persistente y compartido entre instancias) — se activa
 *     automáticamente cuando existen `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`
 *     (los inyecta la integración de Redis del Marketplace de Vercel).
 *  2. **Archivo** (`./.data/users.json` en local; `/tmp/...` en Vercel) — respaldo.
 *  3. **Memoria** — último recurso.
 *
 * Regla clave: **ninguna operación lanza excepciones**. Si Redis o el archivo
 * fallan, se degrada al siguiente nivel en vez de provocar un 500.
 *
 * Seguridad: los tokens de Redis/Upstash son secretos del servidor (nunca se
 * exponen al navegador), a diferencia de la anon key de Supabase. Por eso Redis
 * es el backend adecuado para guardar hashes de contraseña.
 */

import { promises as fs } from "fs";
import path from "path";
import os from "os";
import { hashPassword } from "@/lib/password";

/** Clave única bajo la cual se guarda el array de usuarios en Redis. */
const REDIS_KEY = "proyectyzr:users";

/**
 * Resuelve el directorio de datos del respaldo en archivo.
 * Vercel inyecta `process.env.VERCEL=1` y monta el proyecto como solo lectura.
 */
function resolveDataDir(): string {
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

/** Caché en memoria: respaldo y acelerador dentro de la misma instancia. */
let memoryUsers: StoredUser[] | null = null;

/** Subconjunto mínimo del cliente Redis/Upstash que usamos. */
interface MinimalRedis {
  get(key: string): Promise<unknown>;
  set(key: string, value: string): Promise<unknown>;
}

let redisClient: MinimalRedis | null | undefined;

/**
 * Devuelve el cliente Redis si está configurado (tokens del servidor presentes).
 * Carga el paquete de forma diferida y nunca lanza: ante cualquier fallo devuelve
 * null para que el llamador caiga al respaldo en archivo/memoria.
 */
async function getRedis(): Promise<MinimalRedis | null> {
  if (redisClient !== undefined) return redisClient;
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    redisClient = null;
    return null;
  }
  try {
    const mod = await import("@upstash/redis");
    redisClient = mod.Redis.fromEnv() as unknown as MinimalRedis;
  } catch {
    redisClient = null;
  }
  return redisClient;
}

/** Crea el directorio del archivo si hace falta. Devuelve si es escribible. */
async function ensureDataDir(): Promise<boolean> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    return true;
  } catch {
    return false;
  }
}

/** Lee los usuarios: Redis -> archivo -> memoria. Nunca lanza. */
async function readUsers(): Promise<StoredUser[]> {
  // 1) Redis (fuente de verdad persistente cuando está configurado)
  const redis = await getRedis();
  if (redis) {
    try {
      const raw = await redis.get(REDIS_KEY);
      let parsed: unknown = raw;
      if (typeof raw === "string") {
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = null;
        }
      }
      if (Array.isArray(parsed)) {
        memoryUsers = parsed as StoredUser[];
        return memoryUsers;
      }
      // Redis disponible pero aún vacío
      return memoryUsers ?? [];
    } catch {
      // Redis falló -> memoria (no se toca el archivo en serverless)
      return memoryUsers ?? [];
    }
  }

  // 2) Archivo -> 3) memoria
  try {
    const raw = await fs.readFile(USERS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      memoryUsers = parsed as StoredUser[];
      return memoryUsers;
    }
  } catch {
    // sin archivo o ilegible
  }
  return memoryUsers ?? [];
}

/**
 * Escribe los usuarios en todos los niveles disponibles: memoria (siempre),
 * Redis (si está configurado) y archivo (si es escribible). Nunca lanza.
 */
async function writeUsers(users: StoredUser[]): Promise<void> {
  memoryUsers = users;

  // 1) Redis
  const redis = await getRedis();
  if (redis) {
    try {
      await redis.set(REDIS_KEY, JSON.stringify(users));
      return; // persistencia lograda
    } catch {
      // Redis falló -> se intenta el archivo y, sino, queda en memoria
    }
  }

  // 2) Archivo
  const writable = await ensureDataDir();
  if (!writable) return;
  try {
    await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), "utf-8");
  } catch {
    // FS no escribible: se conserva únicamente en memoria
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
