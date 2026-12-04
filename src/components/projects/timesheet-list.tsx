"use client";

import * as React from "react";
import { useProjectStore } from "@/lib/projects/store";
import type { Timesheet, TimesheetStatus } from "@/lib/projects/types";
import { ProjectSection, SectionHeader, SectionActions, EmptyState, cn } from "@/components/projects/detail-ui";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ClockIcon,
  CheckIcon,
  AlertIcon,
  WalletIcon,
} from "@/components/ui/icons";
import { TimesheetDialog } from "@/components/projects/timesheet-dialog";

export function TimesheetList({ projectId }: { projectId: string }) {
  const { state, setState, hydrated } = useProjectStore();
  const [dialog, setDialog] = React.useState<{ open: boolean; initial: Timesheet | null }>({
    open: false,
    initial: null,
  });
  const [filterStatus, setFilterStatus] = React.useState<TimesheetStatus | "all">("all");

  if (!hydrated) return null;

  let timesheets = state.timesheets.filter((t) => t.project_id === projectId);
  if (filterStatus !== "all") {
    timesheets = timesheets.filter((t) => t.status === filterStatus);
  }
  timesheets.sort((a, b) => (a.work_date < b.work_date ? 1 : -1));

  const approvedHours = round2(
    timesheets
      .filter((t) => t.status === "approved" || t.status === "invoiced")
      .reduce((acc, t) => acc + t.hours, 0)
  );
  const billableValue = round2(
    timesheets
      .filter((t) => t.billable && (t.status === "approved" || t.status === "invoiced"))
      .reduce((acc, t) => acc + t.hours * t.bill_rate_snapshot, 0)
  );

  const statusLabels: Record<TimesheetStatus, string> = {
    draft: "Borrador",
    submitted: "Enviado",
    approved: "Aprobado",
    rejected: "Rechazado",
    invoiced: "Facturado",
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Registro de horas"
        subtitle="Registra las horas trabajadas por tarea. Solo las horas aprobadas y facturables se pueden incluir en una factura."
        actions={
          <>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as TimesheetStatus | "all")}
              className="h-9 rounded-md border border-border bg-background-deep px-2 text-xs text-foreground outline-none focus:border-primary"
            >
              <option value="all">Todos los estados</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setDialog({ open: true, initial: null })}
              className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary"
            >
              <PlusIcon className="h-3.5 w-3.5" /> Nueva hora
            </button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-[var(--hairline)] bg-background-deep p-4">
          <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Horas aprobadas</p>
          <p className="mt-1 font-mono text-lg font-semibold text-success">{approvedHours}h</p>
        </div>
        <div className="rounded-lg border border-[var(--hairline)] bg-background-deep p-4">
          <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Valor facturable</p>
          <p className="mt-1 font-mono text-lg font-semibold text-accent">${billableValue.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}</p>
        </div>
        <div className="rounded-lg border border-[var(--hairline)] bg-background-deep p-4">
          <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Registros</p>
          <p className="mt-1 font-mono text-lg font-semibold text-foreground">{timesheets.length}</p>
        </div>
      </div>

      {timesheets.length === 0 ? (
        <EmptyState message="Todavía no hay registros de horas para este proyecto." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Fecha</th>
                <th className="px-4 py-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Tarea</th>
                <th className="px-4 py-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground text-right">Horas</th>
                <th className="px-4 py-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground text-right">Tarifa venta</th>
                <th className="px-4 py-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Estado</th>
                <th className="px-4 py-2 text-right font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {timesheets.map((timesheet) => (
                <tr key={timesheet.id} className="border-b border-border/70 last:border-0">
                  <td className="px-4 py-3 font-mono text-xs text-foreground">{timesheet.work_date}</td>
                  <td className="px-4 py-3 text-xs text-foreground truncate max-w-[200px]">
                    {timesheet.description ?? "Sin descripción"}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-foreground">{timesheet.hours}h</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground">
                    ${timesheet.bill_rate_snapshot.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 font-mono text-[9px]",
                        timesheet.status === "approved"
                          ? "border-success/40 bg-success/15 text-success"
                          : timesheet.status === "invoiced"
                            ? "border-primary/40 bg-primary/15 text-primary"
                            : timesheet.status === "submitted"
                              ? "border-accent/40 bg-accent/15 text-accent"
                              : timesheet.status === "rejected"
                                ? "border-destructive/40 bg-destructive/15 text-destructive"
                                : "border-border bg-muted text-muted-foreground"
                      )}
                    >
                      {statusLabels[timesheet.status] ?? timesheet.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {timesheet.status === "draft" || timesheet.status === "rejected" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setDialog({ open: true, initial: timesheet })}
                            className="flex h-6 w-6 items-center justify-center rounded border border-border text-muted-foreground hover:border-primary hover:text-primary"
                            title="Editar"
                          >
                            <PencilIcon className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!window.confirm("¿Eliminar este registro de horas?")) return;
                              setState((current) => ({
                                ...current,
                                timesheets: current.timesheets.filter((t) => t.id !== timesheet.id),
                              }));
                            }}
                            className="flex h-6 w-6 items-center justify-center rounded border border-border text-muted-foreground hover:border-destructive hover:text-destructive"
                            title="Eliminar"
                          >
                            <TrashIcon className="h-3 w-3" />
                          </button>
                        </>
                      ) : null}
                      {timesheet.status === "submitted" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setState((current) => ({
                              ...current,
                              timesheets: current.timesheets.map((t) =>
                                t.id === timesheet.id ? { ...t, status: "approved" } : t
                              ),
                            }));
                          }}
                          className="flex h-6 w-6 items-center justify-center rounded border border-success/40 bg-success/10 text-success hover:bg-success/20"
                          title="Aprobar"
                        >
                          <CheckIcon className="h-3 w-3" />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <TimesheetDialog
        open={dialog.open}
        onClose={() => setDialog({ open: false, initial: null })}
        initial={dialog.initial}
        projectId={projectId}
        onSave={async (values) => {
          const timesheet: Timesheet = {
            id: dialog.initial?.id || `tms_${Date.now()}`,
            user_id: "00000000-0000-0000-0000-000000000000",
            project_id: projectId,
            task_id: values.task_id,
            work_date: values.work_date,
            hours: values.hours,
            description: values.description,
            cost_rate_snapshot: values.cost_rate_snapshot,
            bill_rate_snapshot: values.bill_rate_snapshot,
            billable: values.billable,
            status: values.status,
            submitted_at: values.status === "submitted" && !dialog.initial?.submitted_at ? new Date().toISOString() : dialog.initial?.submitted_at ?? null,
            approved_at: dialog.initial?.approved_at ?? null,
            approved_by: dialog.initial?.approved_by ?? null,
            rejected_reason: null,
            created_at: dialog.initial?.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          setState((current) => ({
            ...current,
            timesheets: current.timesheets.map((t) => (t.id === timesheet.id ? timesheet : t)).concat(
              current.timesheets.some((t) => t.id === timesheet.id) ? [] : [timesheet]
            ),
          }));
        }}
      />
    </div>
  );
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
