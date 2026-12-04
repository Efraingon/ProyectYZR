"use client";

import * as React from "react";
import Link from "next/link";
import { useBillingSnapshot } from "@/lib/billing/store";
import type { Project } from "@/lib/types";
import {
  ProjectSection,
  SectionHeader,
  ProjectStatusPill,
  EmptyState,
  SectionActions,
  KpiCardSmall,
  ProgressBar,
} from "@/components/projects/detail-ui";
import { StageList } from "@/components/projects/stage-list";
import { MilestoneList } from "@/components/projects/milestone-list";
import { TimesheetList } from "@/components/projects/timesheet-list";
import { BudgetList } from "@/components/projects/budget-list";
import { FolderIcon, BillingIcon, ActivityIcon, TargetIcon, ClockIcon, PieIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

type TabKey = "resumen" | "actividades" | "hitos" | "tiempo" | "presupuesto" | "facturacion";

const TABS: { key: TabKey; label: string; icon: React.ElementType }[] = [
  { key: "resumen", label: "Resumen", icon: PieIcon },
  { key: "actividades", label: "Etapas y tareas", icon: ActivityIcon },
  { key: "hitos", label: "Hitos", icon: TargetIcon },
  { key: "tiempo", label: "Tiempos", icon: ClockIcon },
  { key: "presupuesto", label: "Presupuesto", icon: TargetIcon },
  { key: "facturacion", label: "Facturación", icon: BillingIcon },
];

export function ProjectDetailView({ project }: { project: Project }) {
  const [tab, setTab] = React.useState<TabKey>("resumen");
  const billing = useBillingSnapshot();

  const tabsWithCounts = React.useMemo(() => {
    return TABS.map((item) => ({ ...item }));
  }, []);

  return (
    <div className="space-y-6">
      {/* Encabezado del proyecto */}
      <ProjectHeader project={project} />

      {/* Resumen financiero */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCardSmall label="Facturado" value="$0" hint="Facturas emitidas" color="text-primary" />
        <KpiCardSmall label="Cobrado" value="$0" hint="Pagos conciliados" color="text-success" />
        <KpiCardSmall label="Costos" value="$0" hint="Mano de obra + gastos" color="text-destructive" />
        <KpiCardSmall label="Margen" value="$0" hint="Facturado menos costos" color="text-accent" />
      </div>

      {/* Pestañas */}
      <div className="flex gap-1 overflow-x-auto border-b border-border" role="tablist">
        {tabsWithCounts.map((item) => {
          const Icon = item.icon;
          const isActive = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setTab(item.key)}
              className={cn(
                "flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 font-mono text-[10px] uppercase tracking-wider transition-colors",
                isActive
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Contenido de pestañas */}
      <div className="mt-6">
        {tab === "resumen" ? (
          <div className="space-y-6">
            <ProjectSummary project={project} billing={billing} />
          </div>
        ) : null}
        {tab === "actividades" ? (
          <StageList projectId={project.id} />
        ) : null}
        {tab === "hitos" ? (
          <MilestoneList projectId={project.id} />
        ) : null}
        {tab === "tiempo" ? (
          <TimesheetList projectId={project.id} />
        ) : null}
        {tab === "presupuesto" ? (
          <BudgetList projectId={project.id} />
        ) : null}
        {tab === "facturacion" ? (
          <div className="flex items-center justify-between gap-3">
            <Link
              href={`/billing?project=${project.id}`}
              className="flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary"
            >
              <BillingIcon className="h-4 w-4" />
              Ir a facturación del proyecto
            </Link>
            <p className="text-xs text-muted-foreground">
              Las facturas vinculadas a este proyecto se muestran en la pestaña Facturación.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ProjectHeader({ project }: { project: Project }) {
  return (
    <article className="panel overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-5 py-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary shrink-0">
            <FolderIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary-foreground/70">
              Proyecto · {project.code ?? "—"}
            </p>
            <h1 className="mt-1 text-lg font-semibold text-foreground tracking-tight">{project.name}</h1>
            <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
              {project.description ?? "Sin descripción registrada."}
            </p>
          </div>
        </div>
        <ProjectStatusPill status={project.status} />
      </div>

      <div className="grid gap-3 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4 border-t border-border">
        <div>
          <p className="font-mono text-[8px] uppercase tracking-wider text-muted-foreground">Estado</p>
          <p className="mt-1 font-mono text-xs text-foreground">
            {project.status.charAt(0).toUpperCase() + project.status.slice(1)}
          </p>
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-wider text-muted-foreground">Fecha de inicio</p>
          <p className="mt-1 font-mono text-xs text-foreground">
            {project.start_date ?? "—"}
          </p>
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-wider text-muted-foreground">Modalidad</p>
          <p className="mt-1 font-mono text-xs text-foreground">
            {project.billing_mode ?? "fixed_price"}
          </p>
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-wider text-muted-foreground">Presupuesto</p>
          <p className="mt-1 font-mono text-xs font-semibold text-accent">
            ${Number(project.budget_amount ?? 0).toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>
      </div>
    </article>
  );
}

function ProjectSummary({
  project,
  billing,
}: {
  project: Project;
  billing: ReturnType<typeof useBillingSnapshot>;
}) {
  // El cálculo real se hará en una fase posterior con projectFinancialSummary.
  return (
    <section className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-foreground">Resumen del proyecto</h3>
        <SectionActions />
      </div>
      <div className="p-5">
        <EmptyState message="El detalle operativo de actividades se muestra en las pestañas Etapas, Hitos, Tiempos y Presupuesto." />
      </div>
    </section>
  );
}
