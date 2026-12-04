"use client";

import * as React from "react";
import type {
  ProjectTask,
  TaskPriority,
  TaskStatus,
} from "@/lib/projects/types";
import { cn } from "@/lib/utils";
import {
  CalendarIcon,
  ClockIcon,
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

export interface TaskDialogProps {
  open: boolean;
  onClose: () => void;
  initial: ProjectTask | null;
  projectId: string;
  stageId: string | null;
  stages: { id: string; name: string }[];
  onSave: (values: {
    stage_id: string | null;
    code: string | null;
    title: string;
    description: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    assignee_id: string | null;
    estimated_hours: number;
    billable: boolean;
    start_date: string | null;
    due_date: string | null;
  }) => Promise<void>;
}

const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "Por hacer",
  in_progress: "En curso",
  blocked: "Bloqueada",
  done: "Hecha",
  cancelled: "Cancelada",
};

const TASK_PRIORITY_LABEL: Record<TaskPriority, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  critical: "Crítica",
};

export function TaskDialog({ open, onClose, initial, projectId, stageId, stages, onSave }: TaskDialogProps) {
  const [form, setForm] = React.useState({
    stage_id: (stageId ?? null) as string | null,
    code: "",
    title: "",
    description: "",
    status: "todo" as TaskStatus,
    priority: "medium" as TaskPriority,
    assignee_id: "",
    estimated_hours: 0,
    billable: true,
    start_date: "",
    due_date: "",
  });
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setForm(
      initial
        ? {
            stage_id: initial.stage_id ?? "",
            code: initial.code ?? "",
            title: initial.title,
            description: initial.description ?? "",
            status: initial.status,
            priority: initial.priority,
            assignee_id: initial.assignee_id ?? "",
            estimated_hours: initial.estimated_hours,
            billable: initial.billable,
            start_date: initial.start_date ?? "",
            due_date: initial.due_date ?? "",
          }
        : {
            stage_id: (stageId ?? null) as string | null,
            code: "",
            title: "",
            description: "",
            status: "todo",
            priority: "medium",
            assignee_id: "",
            estimated_hours: 0,
            billable: true,
            start_date: "",
            due_date: "",
          }
    );
    setError(null);
  }, [open, initial, stageId]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.title.trim()) {
      setError("El título de la tarea es obligatorio.");
      return;
    }
    setPending(true);
    try {
      await onSave({
        stage_id: form.stage_id || null,
        code: form.code.trim() || null,
        title: form.title.trim(),
        description: form.description.trim() || null,
        status: form.status,
        priority: form.priority,
        assignee_id: form.assignee_id.trim() || null,
        estimated_hours: form.estimated_hours,
        billable: form.billable,
        start_date: form.start_date || null,
        due_date: form.due_date || null,
      });
      onClose();
    } catch {
      setError("No se pudo guardar la tarea.");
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
              {initial ? "Editar tarea" : "Nueva tarea"}
            </p>
            <h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-primary-foreground">
              {initial ? <PencilIcon className="h-5 w-5" /> : <PencilIcon className="h-5 w-5" />}
              {initial ? "Editar tarea" : "Nueva tarea"}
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
            <span className={labelClass}>Título</span>
            <input
              autoFocus
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={inputClass}
              placeholder="Título de la tarea"
            />
          </label>

          <label className="block space-y-1.5">
            <span className={labelClass}>Descripción</span>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={areaClass}
              placeholder="Qué se debe hacer"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className={labelClass}>Etapa</span>
              <select
                value={form.stage_id ?? ""}
                onChange={(e) => setForm({ ...form, stage_id: e.target.value || null })}
                className={inputClass}
              >
                <option value="">Sin etapa</option>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>Código</span>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className={inputClass}
                placeholder="DEV-01"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1.5">
              <span className={labelClass}>Estado</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}
                className={inputClass}
              >
                {Object.entries(TASK_STATUS_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>Prioridad</span>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}
                className={inputClass}
              >
                {Object.entries(TASK_PRIORITY_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>Responsable</span>
              <input
                value={form.assignee_id}
                onChange={(e) => setForm({ ...form, assignee_id: e.target.value })}
                className={inputClass}
                placeholder="Nombre o email"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1.5">
              <span className={labelClass}>
                <CalendarIcon className="h-3.5 w-3.5 text-warning" /> Fecha inicio
              </span>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className={inputClass}
              />
            </label>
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
              <span className={labelClass}>
                <ClockIcon className="h-3.5 w-3.5 text-accent" /> Horas estimadas
              </span>
              <input
                type="number"
                min={0}
                step="0.25"
                value={form.estimated_hours}
                onChange={(e) => setForm({ ...form, estimated_hours: Number(e.target.value) || 0 })}
                className={inputClass}
              />
            </label>
          </div>

          <label className="flex items-center gap-3 rounded-md border border-border bg-background-deep px-3 py-2.5">
            <input
              type="checkbox"
              checked={form.billable}
              onChange={(e) => setForm({ ...form, billable: e.target.checked })}
              className="h-4 w-4 accent-[hsl(var(--primary))]"
            />
            <span className="text-sm text-foreground">Horas facturables</span>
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
              {pending ? "Guardando…" : initial ? "Guardar cambios" : "Guardar tarea"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
