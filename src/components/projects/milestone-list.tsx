"use client";

import * as React from "react";
import { useProjectStore } from "@/lib/projects/store";
import { useBillingSnapshot } from "@/lib/billing/store";
import type { ProjectMilestone, MilestoneStatus } from "@/lib/projects/types";
import { ProjectSection, SectionHeader, SectionActions, EmptyState, ProgressBar, cn } from "@/components/projects/detail-ui";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  CalendarIcon,
  TargetIcon,
  ReceiptIcon,
} from "@/components/ui/icons";
import { MilestoneDialog } from "@/components/projects/milestone-dialog";

export function MilestoneList({ projectId }: { projectId: string }) {
  const { state, setState, hydrated } = useProjectStore();
  const billing = useBillingSnapshot();
  const [dialog, setDialog] = React.useState<{ open: boolean; initial: ProjectMilestone | null }>({
    open: false,
    initial: null,
  });

  if (!hydrated) return null;

  const milestones = state.milestones.filter((m) => m.project_id === projectId);

  const statusLabels: Record<MilestoneStatus, string> = {
    pending: "Pendiente",
    in_progress: "En curso",
    completed: "Completado",
    approved: "Aprobado",
    invoiced: "Facturado",
    cancelled: "Cancelado",
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Hitos facturables"
        subtitle="Los hitos aprobados pueden facturarse desde la pestaña Facturación. Cada hito tiene un importe y una fecha de vencimiento."
        actions={
          <button
            type="button"
            onClick={() => setDialog({ open: true, initial: null })}
            className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary"
          >
            <PlusIcon className="h-3.5 w-3.5" /> Nuevo hito
          </button>
        }
      />

      {milestones.length === 0 ? (
        <EmptyState message="Todavía no hay hitos definidos para este proyecto." />
      ) : (
        <div className="space-y-3">
          {milestones.map((milestone) => (
            <MilestoneRow
              key={milestone.id}
              milestone={milestone}
              statusLabels={statusLabels}
              onEdit={(initial) => setDialog({ open: true, initial })}
              onDelete={async (id) => {
                if (!window.confirm(`¿Eliminar el hito "${milestone.name}"?`)) return;
                setState((current) => ({
                  ...current,
                  milestones: current.milestones.filter((m) => m.id !== id),
                }));
              }}
            />
          ))}
        </div>
      )}

      <MilestoneDialog
        open={dialog.open}
        onClose={() => setDialog({ open: false, initial: null })}
        initial={dialog.initial}
        projectId={projectId}
        onSave={async (values) => {
          const milestone: ProjectMilestone = {
            id: dialog.initial?.id || `mls_${Date.now()}`,
            project_id: projectId,
            stage_id: values.stage_id,
            name: values.name,
            description: values.description,
            due_date: values.due_date,
            amount: values.amount,
            billing_percentage: values.billing_percentage,
            status: values.status,
            completed_at: dialog.initial?.completed_at ?? null,
            approved_at: values.status === "approved" && !dialog.initial?.approved_at ? new Date().toISOString() : dialog.initial?.approved_at ?? null,
            approved_by: values.status === "approved" ? "00000000-0000-0000-0000-000000000000" : null,
            evidence_url: null,
            created_at: dialog.initial?.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          setState((current) => ({
            ...current,
            milestones: current.milestones.map((m) => (m.id === milestone.id ? milestone : m)).concat(
              current.milestones.some((m) => m.id === milestone.id) ? [] : [milestone]
            ),
          }));
        }}
      />
    </div>
  );
}

function MilestoneRow({
  milestone,
  statusLabels,
  onEdit,
  onDelete,
}: {
  milestone: ProjectMilestone;
  statusLabels: Record<MilestoneStatus, string>;
  onEdit: (initial: ProjectMilestone) => void;
  onDelete: (id: string) => Promise<void>;
}) {
  const invoiced = milestone.status === "invoiced";
  const pct = milestone.amount > 0 ? Math.min(100, Math.round((milestone.amount / milestone.amount) * 100)) : 0;

  return (
    <article className="panel overflow-hidden">
      <div className="border-b border-border px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <TargetIcon className="h-4 w-4 text-accent" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{milestone.name}</p>
            <p className="mt-0.5 text-[9px] text-muted-foreground truncate">
              {milestone.description ?? "Sin descripción"} · {milestone.due_date ?? "Sin fecha"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "rounded-full border px-2.5 py-1 font-mono text-[10px]",
              milestone.status === "approved"
                ? "border-success/40 bg-success/15 text-success"
                : milestone.status === "invoiced"
                  ? "border-primary/40 bg-primary/15 text-primary"
                  : milestone.status === "cancelled"
                    ? "border-destructive/40 bg-destructive/15 text-destructive"
                    : "border-border bg-muted text-muted-foreground"
            )}
          >
            {statusLabels[milestone.status] ?? milestone.status}
          </span>
          <button
            type="button"
            onClick={() => onEdit(milestone)}
            className="flex h-6 w-6 items-center justify-center rounded border border-border text-muted-foreground hover:border-primary hover:text-primary"
            title="Editar hito"
          >
            <PencilIcon className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(milestone.id)}
            className="flex h-6 w-6 items-center justify-center rounded border border-border text-muted-foreground hover:border-destructive hover:text-destructive"
            title="Eliminar hito"
          >
            <TrashIcon className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="px-5 py-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Importe</p>
            <p className="mt-1 font-mono text-sm text-foreground">${milestone.amount.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}</p>
          </div>
          <div>
            <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Estado de facturación</p>
            <p className="mt-1 font-mono text-sm">
              <span
                className={cn(
                  "font-semibold",
                  invoiced ? "text-primary" : milestone.status === "approved" ? "text-success" : "text-muted-foreground"
                )}
              >
                {invoiced ? "Facturado" : milestone.status === "approved" ? "Listo para facturar" : "Pendiente"}
              </span>
            </p>
          </div>
        </div>

        <div className="mt-3">
          <div className="flex justify-between items-center mb-1">
            <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Avance de facturación</span>
            <span className="font-mono text-xs font-semibold text-foreground">{pct}%</span>
          </div>
          <ProgressBar value={pct} color={invoiced ? "bg-success" : "bg-primary"} />
        </div>
      </div>

      <div className="border-t border-border px-5 py-3 flex items-center justify-between gap-2">
        {milestone.status === "approved" && !invoiced ? (
          <button
            type="button"
            onClick={() => window.location.assign(`/billing?project=${milestone.project_id}&tab=facturas`)}
            className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 font-mono text-[9px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary"
          >
            <ReceiptIcon className="h-3.5 w-3.5" />
            Facturar hito
          </button>
        ) : null}
      </div>
    </article>
  );
}
