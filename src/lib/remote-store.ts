import "server-only";

import type { ProjectState } from "@/lib/projects/types";
import type { BillingState } from "@/lib/billing/types";

/**
 * Store servidor en Redis (Upstash) para proyectos y facturación POR USUARIO.
 * Fail-safe: si Redis no está configurado o falla, read devuelve null y write
 * es un no-op (el cliente sigue usando localStorage como respaldo).
 *
 * Claves: `proyectyzr:projects:<userId>` y `proyectyzr:billing:<userId>`.
 */

const projectsKey = (userId: string) => `proyectyzr:projects:${userId}`;
const billingKey = (userId: string) => `proyectyzr:billing:${userId}`;

interface MinimalRedis {
  get(key: string): Promise<unknown>;
  set(key: string, value: string): Promise<unknown>;
}

let redisClient: MinimalRedis | null | undefined;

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

async function readJson<T>(key: string): Promise<T | null> {
  const redis = await getRedis();
  if (!redis) return null;
  try {
    const raw = await redis.get(key);
    if (raw == null) return null;
    return (typeof raw === "string" ? JSON.parse(raw) : raw) as T;
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  const redis = await getRedis();
  if (!redis) return;
  try {
    await redis.set(key, JSON.stringify(value));
  } catch {
    // fail-safe: no lanza
  }
}

export async function readRemoteProjectState(userId: string): Promise<ProjectState | null> {
  return readJson<ProjectState>(projectsKey(userId));
}

export async function writeRemoteProjectState(userId: string, state: ProjectState): Promise<void> {
  await writeJson(projectsKey(userId), state);
}

export async function readRemoteBillingState(userId: string): Promise<BillingState | null> {
  return readJson<BillingState>(billingKey(userId));
}

export async function writeRemoteBillingState(userId: string, state: BillingState): Promise<void> {
  await writeJson(billingKey(userId), state);
}

/** Indica si Redis está configurado (para que el cliente sepa si sincronizar). */
export function isRedisConfigured(): boolean {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}
