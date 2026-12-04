"use client";

import * as React from "react";
import type { ProjectMilestone, MilestoneStatus } from "@/lib/projects/types";
import { cn } from "@/lib/utils";
import {
  CalendarIcon,
  PencilIcon,
  TrashIcon,
} from "@/components/ui/icons";

const inputClass =
  "h-10 w-full rounded-md border border-border bg-background-deep px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary";
const areaClass = cn(inputClass, "h-auto min-h-[76px] py-2");
const labelClass =
  "flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground";

function fieldError(message: string | null) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
      {message}
    </p>
  );
}

export interface MilestoneDialogProps {
  open: boolean;
  onClose: () => void;
  initial: ProjectMilestone | null;
  projectId: string;
  onSave: (values: {
    stage_id: string | null;
    name: string;
    description: string | null;
    due_date: string | null;
    amount: number;
    billing_percentage: number | null;
    status: MilestoneStatus;
  }) => Promise<void>;
}

const MILESTONE_STATUS_LABEL: Record<MilestoneStatus, string> = {
  pending: "Pendiente",
  in_progress: "En curso",
  completed: "Completado",
  approved: "Aprobado",
  invoiced: "Facturado",
  cancelled: "Cancelado",
};

export function MilestoneDialog({ open, onClose, initial, projectId, onSave }: MilestoneDialogProps) {
  const [form, setForm] = React.useState({
    stage_id: "",
    name: "",
    description: "",
    due_date: "",
    amount: 0,
    billing_percentage: null as number | null,
    status: "pending" as MilestoneStatus,
  });
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setForm(
      initial
        ? {
            stage_id: initial.stage_id ?? "",
            name: initial.name,
            description: initial.description ?? "",
            due_date: initial.due_date ?? "",
            amount: initial.amount,
            billing_percentage: initial.billing_percentage,
            status: initial.status,
          }
        : {
            stage_id: "",
            name: "",
            description: "",
            due_date: "",
            amount: 0,
            billing_percentage: null,
            status: "pending",
          }
    );
    setError(null);
  }, [open, initial]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("El nombre del hito es obligatorio.");
      return;
    }
    if (form.amount < 0) {
      setError("El importe no puede ser negativo.");
      return;
    }
    setPending(true);
    try {
      await onSave({
        stage_id: form.stage_id || null,
        name: form.name.trim(),
        description: form.description.trim() || null,
        due_date: form.due_date || null,
        amount: form.amount,
        billing_percentage: form.billing_percentage,
        status: form.status,
      });
      onClose();
    } catch {
      setError("No se pudo guardar el hito.");
    } finally {
      setPending(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="hairline-grid accent-glow w-full max-w-lg overflow-hidden rounded-xl border border-primary/40 bg-card shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] bg-primary px-6 py-4">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-primary-foreground/70">
              {initial ? "Editar hito" : "Nuevo hito"}
            </p>
            <h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-primary-foreground">
              {initial ? <PencilIcon className="h-5 w-5" /> : <PencilIcon className="h-5 w-5" />}
              {initial ? "Editar hito" : "Nuevo hito"}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            className="rounded-md border border-primary-foreground/30 px-2 py-1 font-mono text-xs text-primary-foreground hover:bg-primary-foreground/10"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <label className="block space-y-1.5">
            <span className={labelClass}>Nombre</span>
            <input
              autoFocus
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClass}
              placeholder="Nombre del hito entregable"
            />
          </label>

          <label className="block space-y-1.5">
            <span className={labelClass}>Descripción (entregable verificable)</span>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={areaClass}
              placeholder="¿Qué se debe entregar para considerar el hito completado?"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className={labelClass}>Estado</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as MilestoneStatus })}
                className={inputClass}
              >
                {Object.entries(MILESTONE_STATUS_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>Importe facturable</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) || 0 })}
                className={inputClass}
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className={labelClass}>
                <CalendarIcon className="h-3.5 w-3.5 text-warning" /> Fecha vencimiento
              </span>
              <input
                type="date"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>% del presupuesto</span>
              <input
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={form.billing_percentage ?? ""}
                onChange={(e) => setForm({ ...form, billing_percentage: Number(e.target.value) || null })}
                className={inputClass}
                placeholder="Opcional"
              />
            </label>
          </div>

          {fieldError(error)}
          <div className="flex justify-end gap-3 border-t border-border pt-5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border px-4 py-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-md bg-primary px-5 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary disabled:opacity-60"
            >
              {pending ? "Guardando…" : initial ? "Guardar cambios" : "Guardar hito"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
