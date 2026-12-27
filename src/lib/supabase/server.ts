import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Project } from "@/lib/types";
import { createSeedProjectState } from "@/lib/projects/seed";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder-anon-key";

/** Server-only Supabase client (anon key only). */
export function createClient() {
  return createSupabaseClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    // Degradar rápido cuando Supabase no resuelve (sin reintentos de8s+).
    db: { retry: false, timeout: 4000 },
  });
}

/**
 * Fetch projects for a user on the server.
 *
 * When Supabase is unavailable (DNS caído, proyecto pausado, sin red) degrada a
 * los proyectos demo locales (`src/lib/projects/seed.ts`) en lugar de dejar el
 * directorio/facturación vacíos. El fallback evita además los ~8s de reintentos
 * del cliente postgrest porque `createClient` ya se configuró con `retry:false`.
 */
export async function fetchDemoProjects(userId: string): Promise<{
  projects: Project[];
  error: string | null;
}> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return { projects: (data as Project[]) ?? [], error: null };
  } catch (err) {
    // Supabase no disponible -> respaldo local (datos demo).
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "[projects] Supabase no disponible, usando seed local:",
        err instanceof Error ? err.message : err
      );
    }
    return {
      projects: createSeedProjectState().projects as Project[],
      error: null,
    };
  }
}
