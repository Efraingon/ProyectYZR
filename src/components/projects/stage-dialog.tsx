"use client";

import * as React from "react";
import type { ProjectStage, StageStatus } from "@/lib/projects/types";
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

export interface StageDialogProps {
  open: boolean;
  onClose: () => void;
  initial: ProjectStage | null;
  projectId: string;
  onSave: (values: {
    name: string;
    description: string;
    status: StageStatus;
    position: number;
    planned_start: string | null;
    planned_end: string | null;
    actual_start: string | null;
    actual_end: string | null;
    weight: number;
  }) => Promise<void>;
}

const STAGE_STATUS_LABEL: Record<StageStatus, string> = {
  pending: "Pendiente",
  in_progress: "En curso",
  completed: "Completada",
  blocked: "Bloqueada",
};

export function StageDialog({ open, onClose, initial, projectId, onSave }: StageDialogProps) {
  const [form, setForm] = React.useState({
    name: "",
    description: "",
    status: "pending" as StageStatus,
    position: 0,
    planned_start: "",
    planned_end: "",
    actual_start: "",
    actual_end: "",
    weight: 0,
  });
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setForm(
      initial
        ? {
            name: initial.name,
            description: initial.description ?? "",
            status: initial.status,
            position: initial.position,
            planned_start: initial.planned_start ?? "",
            planned_end: initial.planned_end ?? "",
            actual_start: initial.actual_start ?? "",
            actual_end: initial.actual_end ?? "",
            weight: initial.weight,
          }
        : {
            name: "",
            description: "",
            status: "pending",
            position: 0,
            planned_start: "",
            planned_end: "",
            actual_start: "",
            actual_end: "",
            weight: 0,
          }
    );
    setError(null);
  }, [open, initial]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("El nombre de la etapa es obligatorio.");
      return;
    }
    setPending(true);
    try {
      await onSave({
        name: form.name.trim(),
        description: form.description.trim(),
        status: form.status,
        position: form.position,
        planned_start: form.planned_start || null,
        planned_end: form.planned_end || null,
        actual_start: form.actual_start || null,
        actual_end: form.actual_end || null,
        weight: form.weight,
      });
      onClose();
    } catch {
      setError("No se pudo guardar la etapa.");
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
              {initial ? "Editar etapa" : "Nueva etapa"}
            </p>
            <h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-primary-foreground">
              {initial ? <PencilIcon className="h-5 w-5" /> : <PencilIcon className="h-5 w-5" />}
              {initial ? "Editar etapa" : "Nueva etapa"}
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
              placeholder="Nombre de la etapa"
            />
          </label>

          <label className="block space-y-1.5">
            <span className={labelClass}>Descripción</span>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={areaClass}
              placeholder="Qué se logra en esta etapa"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className={labelClass}>Estado</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StageStatus })}
                className={inputClass}
              >
                {Object.entries(STAGE_STATUS_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>Orden</span>
              <input
                type="number"
                min={0}
                value={form.position}
                onChange={(e) => setForm({ ...form, position: Number(e.target.value) || 0 })}
                className={inputClass}
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <label className="block space-y-1.5">
              <span className={labelClass}>
                <CalendarIcon className="h-3.5 w-3.5 text-warning" /> Inicio planificado
              </span>
              <input
                type="date"
                value={form.planned_start}
                onChange={(e) => setForm({ ...form, planned_start: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>
                <CalendarIcon className="h-3.5 w-3.5 text-warning" /> Fin planificado
              </span>
              <input
                type="date"
                value={form.planned_end}
                onChange={(e) => setForm({ ...form, planned_end: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>
                <CalendarIcon className="h-3.5 w-3.5 text-success" /> Inicio real
              </span>
              <input
                type="date"
                value={form.actual_start}
                onChange={(e) => setForm({ ...form, actual_start: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>
                <CalendarIcon className="h-3.5 w-3.5 text-success" /> Fin real
              </span>
              <input
                type="date"
                value={form.actual_end}
                onChange={(e) => setForm({ ...form, actual_end: e.target.value })}
                className={inputClass}
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className={labelClass}>
              <PencilIcon className="h-3.5 w-3.5 text-accent" /> Peso en el avance (%)
            </span>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={form.weight}
              onChange={(e) => setForm({ ...form, weight: Number(e.target.value) || 0 })}
              className={inputClass}
              placeholder="0"
            />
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
              {pending ? "Guardando…" : initial ? "Guardar cambios" : "Guardar etapa"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
