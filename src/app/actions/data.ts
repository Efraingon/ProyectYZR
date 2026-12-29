"use server";

import { getSession } from "@/lib/auth";
import {
  readRemoteProjectState,
  writeRemoteProjectState,
  readRemoteBillingState,
  writeRemoteBillingState,
} from "@/lib/remote-store";
import type { ProjectState } from "@/lib/projects/types";
import type { BillingState } from "@/lib/billing/types";

/**
 * Acciones server para sincronizar proyectos/facturación con Redis (por usuario).
 * El usuario se toma de la sesión (no del cliente) para evitar suplantación.
 * Fail-safe: si no hay sesión o Redis no está configurado, devuelven null / no-op.
 */

export async function loadProjectStateAction(): Promise<ProjectState | null> {
  const session = await getSession();
  if (!session) return null;
  return readRemoteProjectState(session.sub);
}

export async function saveProjectStateAction(state: ProjectState): Promise<boolean> {
  const session = await getSession();
  if (!session) return false;
  await writeRemoteProjectState(session.sub, state);
  return true;
}

export async function loadBillingStateAction(): Promise<BillingState | null> {
  const session = await getSession();
  if (!session) return null;
  return readRemoteBillingState(session.sub);
}

export async function saveBillingStateAction(state: BillingState): Promise<boolean> {
  const session = await getSession();
  if (!session) return false;
  await writeRemoteBillingState(session.sub, state);
  return true;
}
