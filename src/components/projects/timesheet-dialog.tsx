"use client";

import * as React from "react";
import type { Timesheet } from "@/lib/projects/types";
import { cn } from "@/lib/utils";
import {
  CalendarIcon,
  ClockIcon,
  PencilIcon,
  TrashIcon,
  WalletIcon,
  AlertIcon,
} from "@/components/ui/icons";

const inputClass =
  "h-10 w-full rounded-md border border-border bg-background-deep px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary";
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

export interface TimesheetDialogProps {
  open: boolean;
  onClose: () => void;
  initial: Timesheet | null;
  projectId: string;
  onSave: (values: {
    task_id: string | null;
    work_date: string;
    hours: number;
    description: string | null;
    cost_rate_snapshot: number;
    bill_rate_snapshot: number;
    billable: boolean;
    status: "draft" | "submitted";
  }) => Promise<void>;
}

const TASK_OPTIONS = [
  { id: "tsk_demo_1", title: "Entrevistas de requisitos" },
  { id: "tsk_demo_2", title: "Especificación funcional aprobada" },
  { id: "tsk_demo_3", title: "Diseño de wireframes y maquetas" },
  { id: "tsk_demo_4", title: "Guía de estilo y componentes" },
  { id: "tsk_demo_5", title: "Módulo de facturación y cotizaciones" },
  { id: "tsk_demo_6", title: "Gestión de actividades de proyecto" },
  { id: "tsk_demo_7", title: "Pruebas funcionales y de integración" },
];

export function TimesheetDialog({ open, onClose, initial, projectId, onSave }: TimesheetDialogProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = React.useState({
    task_id: (initial?.task_id ?? null) as string | null,
    work_date: initial?.work_date ?? today,
    hours: initial?.hours ?? 0,
    description: initial?.description ?? "",
    cost_rate_snapshot: initial?.cost_rate_snapshot ?? 30,
    bill_rate_snapshot: initial?.bill_rate_snapshot ?? 60,
    billable: initial?.billable ?? true,
    status: (initial?.status === "submitted" ? "submitted" : "draft") as "draft" | "submitted",
  });
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setForm((prev) => ({
      ...prev,
      task_id: initial?.task_id ?? prev.task_id,
      work_date: initial?.work_date ?? today,
      hours: initial?.hours ?? prev.hours,
      description: initial?.description ?? prev.description,
      cost_rate_snapshot: initial?.cost_rate_snapshot ?? prev.cost_rate_snapshot,
      bill_rate_snapshot: initial?.bill_rate_snapshot ?? prev.bill_rate_snapshot,
      billable: initial?.billable ?? prev.billable,
      status: (initial?.status === "submitted" ? "submitted" : "draft") as "draft" | "submitted",
    }));
    setError(null);
  }, [open, initial, today]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.description.trim()) {
      setError("Describe el trabajo realizado.");
      return;
    }
    if (form.hours <= 0) {
      setError("Las horas deben ser mayores que cero.");
      return;
    }
    if (form.hours > 24) {
      setError("No se pueden registrar más de 24 horas en un día.");
      return;
    }
    setPending(true);
    try {
      await onSave({
        task_id: form.task_id || null,
        work_date: form.work_date,
        hours: form.hours,
        description: form.description.trim() || null,
        cost_rate_snapshot: form.cost_rate_snapshot,
        bill_rate_snapshot: form.bill_rate_snapshot,
        billable: form.billable,
        status: form.status,
      });
      onClose();
    } catch {
      setError("No se pudo guardar el registro de horas.");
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
              {initial ? "Editar horas" : "Registrar horas"}
            </p>
            <h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-primary-foreground">
              {initial ? <PencilIcon className="h-5 w-5" /> : <ClockIcon className="h-5 w-5" />}
              {initial ? "Editar horas" : "Registrar horas"}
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
            <span className={labelClass}>
              <CalendarIcon className="h-3.5 w-3.5 text-warning" /> Fecha de trabajo
            </span>
            <input
              autoFocus
              type="date"
              required
              value={form.work_date}
              onChange={(e) => setForm({ ...form, work_date: e.target.value })}
              className={inputClass}
            />
          </label>

          <label className="block space-y-1.5">
            <span className={labelClass}>
              <ClockIcon className="h-3.5 w-3.5 text-accent" /> Horas trabajadas
            </span>
            <input
              type="number"
              min={0.01}
              max={24}
              step="0.25"
              required
              value={form.hours}
              onChange={(e) => setForm({ ...form, hours: Number(e.target.value) })}
              className={inputClass}
            />
          </label>

          <label className="block space-y-1.5">
            <span className={labelClass}>
              <WalletIcon className="h-3.5 w-3.5 text-primary" /> Tarea (opcional)
            </span>
            <select
              value={form.task_id ?? ""}
              onChange={(e) => setForm({ ...form, task_id: e.target.value || null })}
              className={inputClass}
            >
              <option value="">Sin tarea específica</option>
              {TASK_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className={labelClass}>
              <AlertIcon className="h-3.5 w-3.5 text-muted-foreground" /> Descripción
            </span>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClass}
              placeholder="¿Qué se hizo?"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1.5">
              <span className={labelClass}>Tarifa de costo/hora</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.cost_rate_snapshot}
                onChange={(e) => setForm({ ...form, cost_rate_snapshot: Number(e.target.value) || 0 })}
                className={inputClass}
              />
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>Tarifa de venta/hora</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.bill_rate_snapshot}
                onChange={(e) => setForm({ ...form, bill_rate_snapshot: Number(e.target.value) || 0 })}
                className={inputClass}
              />
            </label>
            <label className="flex items-center gap-3 rounded-md border border-border bg-background-deep px-3 py-2.5">
              <input
                type="checkbox"
                checked={form.billable}
                onChange={(e) => setForm({ ...form, billable: e.target.checked })}
                className="h-4 w-4 accent-[hsl(var(--primary))]"
              />
              <span className="text-sm text-foreground">Horas facturables</span>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className={labelClass}>Estado inicial</span>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as "draft" | "submitted" })}
              className={inputClass}
            >
              <option value="draft">Borrador</option>
              <option value="submitted">Enviar para aprobación</option>
            </select>
          </label>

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
              {pending ? "Guardando…" : initial ? "Guardar cambios" : "Guardar horas"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
