"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { DEMO_USER_ID } from "@/lib/constants";
import type { Project } from "@/lib/types";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { ArrowRightIcon } from "@/components/ui/icons";
import { ProjectDetailView } from "@/components/projects/project-detail-view";
import { useProjectStore } from "@/lib/projects/store";

export const dynamic = "force-dynamic";

export default function ProjectsDetailPage() {
  const params = useParams();
  const projectId = (params as { id?: string }).id;
  const { state: projectState, hydrated } = useProjectStore();

  const [project, setProject] = React.useState<Project | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!projectId) {
      setError("ID de proyecto no proporcionado.");
      return;
    }

    // 1) Primero intenta desde el store local (localStorage / seed)
    const local = projectState.projects.find((p) => p.id === projectId);
    if (local) {
      setProject(local);
      setError(null);
      return;
    }

    // 2) Intenta desde Supabase (si está configurado)
    (async () => {
      try {
        const { data, error: dbError } = await supabase
          .from("projects")
          .select("*")
          .eq("id", projectId)
          .eq("user_id", DEMO_USER_ID)
          .maybeSingle();

        if (dbError) throw dbError;
        const found = (data as Project) ?? null;
        if (found) {
          setProject(found);
          setError(null);
        } else {
          setError("Proyecto no encontrado.");
        }
      } catch {
        setError("Proyecto no disponible en este entorno.");
      }
    })();
  }, [projectId, projectState.projects]);

  if (!hydrated) {
    return (
      <div className="min-h-screen lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
        <AppSidebar active="proyectos" session={{ name: "Usuario Demo", email: "demo@proyectos.local", role: "demo" }} />
        <div className="min-w-0 p-10">
          <p className="text-muted-foreground">Cargando proyecto…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <AppSidebar active="proyectos" session={{ name: "Usuario Demo", email: "demo@proyectos.local", role: "demo" }} />

      <div className="min-w-0">
        <header className="flex h-[60px] items-center justify-between border-b border-[var(--hairline)] bg-card/70 px-6 backdrop-blur-sm lg:px-10">
          <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
            <span>WORKSPACE</span>
            <span className="text-primary">/</span>
            <span className="text-foreground">PROYECTOS</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden font-mono text-[10px] text-muted-foreground sm:inline">
              {new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", year: "numeric" }).format(new Date())}
            </span>
            {project ? (
              <span className="rounded-full border border-primary/50 bg-primary/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest text-primary">
                Detalle
              </span>
            ) : null}
          </div>
        </header>

        <main className="px-6 py-8 lg:px-10 lg:py-10">
          {error ? (
            <div className="panel mb-6 border-l-4 border-l-destructive p-4 text-sm text-destructive">
              {error}
              <button
                type="button"
                onClick={() => window.location.assign("/projects")}
                className="mt-3 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-primary hover:text-secondary"
              >
                <ArrowRightIcon className="h-3 w-3" /> Volver al directorio
              </button>
            </div>
          ) : null}
          {project ? <ProjectDetailView project={project} /> : null}
        </main>
      </div>
    </div>
  );
}
