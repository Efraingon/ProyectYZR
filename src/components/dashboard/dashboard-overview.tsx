"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { readProjectState } from "@/lib/projects/store";
import { useCurrentUserId, useRedisEnabled } from "@/components/user-scope";
import { loadProjectStateAction } from "@/app/actions/data";
import { AnalyticsCharts } from "@/components/dashboard/analytics-charts";
import { ProjectsPanel } from "@/components/dashboard/projects-panel";
import type { Project } from "@/lib/types";

const KPI_STYLES = [
  { label: "Total de proyectos", color: "border-t-primary", text: "text-primary" },
  { label: "En curso", color: "border-t-accent", text: "text-accent" },
  { label: "Pendientes", color: "border-t-warning", text: "text-warning" },
  { label: "Completados", color: "border-t-success", text: "text-success" },
];

/**
 * Secciones de datos del dashboard (KPIs, analítica y registro de proyectos).
 * Lee los proyectos del usuario actual (localStorage por usuario), compartiendo
 * el mismo queryKey que ProjectsPanel para que ambos se refresquen juntos.
 */
export function DashboardOverview() {
  const userId = useCurrentUserId();
  const redisEnabled = useRedisEnabled();
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["dashboard-projects", userId],
    queryFn: async () => {
      const local = readProjectState(userId).projects as Project[];
      if (!redisEnabled) return local;
      const remote = await loadProjectStateAction();
      return (remote?.projects ?? local) as Project[];
    },
    staleTime: 0,
  });

  const counts = [
    projects.length,
    projects.filter((p) => p.status === "active").length,
    projects.filter((p) => p.status === "pending").length,
    projects.filter((p) => p.status === "completed").length,
  ];

  return (
    <>
      <section aria-label="Indicadores" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPI_STYLES.map((kpi, index) => (
          <div key={kpi.label} className={`panel border-t-4 ${kpi.color} p-5`}>
            <div className="flex items-start justify-between">
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                {kpi.label}
              </p>
              <span className={`font-mono text-[10px] ${kpi.text}`}>0{index + 1}</span>
            </div>
            <p className={`mt-4 font-mono text-4xl font-semibold ${kpi.text}`}>{counts[index]}</p>
            <div className="mt-4 h-1 w-full bg-muted">
              <div
                className={`h-full ${kpi.color.replace("border-t-", "bg-")}`}
                style={{ width: `${Math.min(100, counts[index] * 20 + 20)}%` }}
              />
            </div>
          </div>
        ))}
      </section>

      <section id="analitica" className="scroll-mt-6">
        <div className="mb-4 flex items-center gap-3">
          <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-foreground">Analítica</h2>
          <span className="h-px flex-1 bg-[var(--hairline)]" />
          <span className="font-mono text-[10px] text-primary">02 / 03</span>
        </div>
        <AnalyticsCharts projects={projects} activities={[]} />
      </section>

      <section id="proyectos" className="scroll-mt-6">
        <div className="mb-4 flex items-center gap-3">
          <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-foreground">Proyectos</h2>
          <span className="h-px flex-1 bg-[var(--hairline)]" />
          <span className="font-mono text-[10px] text-primary">03 / 03</span>
        </div>
        <ProjectsPanel initialProjects={projects} />
      </section>
    </>
  );
}
