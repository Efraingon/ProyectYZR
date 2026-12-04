"use client";

import * as React from "react";
import { useProjectStore } from "@/lib/projects/store";
import type { ProjectStage, ProjectTask, ProjectSubtask } from "@/lib/projects/types";
import { ProjectSection, SectionHeader, SectionActions, EmptyState, ProgressBar, cn } from "@/components/projects/detail-ui";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  CheckIcon,
  ArrowRightIcon,
  FolderIcon,
  ClockIcon,
  AlertIcon,
} from "@/components/ui/icons";
import { StageDialog } from "@/components/projects/stage-dialog";
import { TaskDialog } from "@/components/projects/task-dialog";

export function StageList({ projectId }: { projectId: string }) {
  const { state, setState, hydrated } = useProjectStore();
  const [stageDialog, setStageDialog] = React.useState<{ open: boolean; initial: ProjectStage | null }>({
    open: false,
    initial: null,
  });
  const [taskDialog, setTaskDialog] = React.useState<{ open: boolean; initial: ProjectTask | null; stageId: string | null }>({
    open: false,
    initial: null,
    stageId: null,
  });
  const [openSubtask, setOpenSubtask] = React.useState<string | null>(null);

  if (!hydrated) return null;

  const stages = state.stages.filter((s) => s.project_id === projectId).sort((a, b) => a.position - b.position);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Etapas y tareas"
        subtitle="Organiza el proyecto en etapas, divide cada etapa en tareas y cada tarea en subtareas de checklist."
        actions={
          <button
            type="button"
            onClick={() => setStageDialog({ open: true, initial: null })}
            className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary"
          >
            <PlusIcon className="h-3.5 w-3.5" /> Nueva etapa
          </button>
        }
      />

      {stages.length === 0 ? (
        <EmptyState message="Todavía no hay etapas. Agrega la primera etapa para organizar el trabajo del proyecto." />
      ) : (
        <div className="space-y-4">
          {stages.map((stage) => (
            <StageCard
              key={stage.id}
              stage={stage}
              projectId={projectId}
              setState={setState}
              setTaskDialog={setTaskDialog}
              onEditStage={(initial) => setStageDialog({ open: true, initial })}
              onDeleteStage={async (id: string) => {
                if (!window.confirm(`¿Eliminar la etapa "${stage.name}" y sus tareas?`)) return;
                setState((current) => ({
                  ...current,
                  stages: current.stages.filter((s) => s.id !== id),
                  tasks: current.tasks.filter((t) => !(t.stage_id === id)),
                }));
              }}
              onAddTask={() => setTaskDialog({ open: true, initial: null, stageId: stage.id })}
              onToggleSubtask={(taskId: string) => setOpenSubtask((prev) => (prev === taskId ? null : taskId))}
            />
          ))}
        </div>
      )}

      <StageDialog
        open={stageDialog.open}
        onClose={() => setStageDialog({ open: false, initial: null })}
        initial={stageDialog.initial}
        projectId={projectId}
        onSave={async (values: {
          name: string;
          description: string;
          status: string;
          position: number;
          planned_start: string | null;
          planned_end: string | null;
          actual_start: string | null;
          actual_end: string | null;
          weight: number;
        }) => {
          const nextId = state.stages.length + 1;
          const stage: ProjectStage = {
            id: stageDialog.initial?.id || `pst_${Date.now()}`,
            project_id: projectId,
            name: values.name,
            description: values.description,
            position: stageDialog.initial?.position ?? nextId,
            status: values.status as any,
            planned_start: values.planned_start,
            planned_end: values.planned_end,
            actual_start: values.actual_start,
            actual_end: values.actual_end,
            weight: values.weight,
            created_at: stageDialog.initial?.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          setState((current) => ({
            ...current,
            stages: current.stages.map((s) => (s.id === stage.id ? stage : s)).concat(
              current.stages.some((s) => s.id === stage.id) ? [] : [stage]
            ),
          }));
        }}
      />

      <TaskDialog
        open={taskDialog.open}
        onClose={() => setTaskDialog({ open: false, initial: null, stageId: null })}
        initial={taskDialog.initial}
        projectId={projectId}
        stageId={taskDialog.stageId}
        stages={stages}
        onSave={async (values: {
          stage_id: string | null;
          code: string | null;
          title: string;
          description: string | null;
          status: string;
          priority: string;
          assignee_id: string | null;
          estimated_hours: number;
          billable: boolean;
          start_date: string | null;
          due_date: string | null;
        }) => {
          const task: ProjectTask = {
            id: taskDialog.initial?.id || `tsk_${Date.now()}`,
            project_id: projectId,
            stage_id: values.stage_id,
            code: values.code,
            title: values.title,
            description: values.description,
            status: values.status as any,
            priority: values.priority as any,
            assignee_id: values.assignee_id,
            estimated_hours: values.estimated_hours,
            billable: values.billable,
            start_date: values.start_date,
            due_date: values.due_date,
            completed_at: taskDialog.initial?.completed_at ?? null,
            position: taskDialog.initial?.position ?? state.tasks.filter((t) => t.stage_id === values.stage_id).length + 1,
            created_at: taskDialog.initial?.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          setState((current) => ({
            ...current,
            tasks: current.tasks.map((t) => (t.id === task.id ? task : t)).concat(
              current.tasks.some((t) => t.id === task.id) ? [] : [task]
            ),
          }));
        }}
      />
    </div>
  );
}

function StageCard({
  stage,
  projectId,
  setState,
  setTaskDialog,
  onEditStage,
  onDeleteStage,
  onAddTask,
  onToggleSubtask,
}: {
  stage: ProjectStage;
  projectId: string;
  setState: React.Dispatch<React.SetStateAction<ReturnType<typeof useProjectStore>["state"]>>;
  setTaskDialog: React.Dispatch<React.SetStateAction<{ open: boolean; initial: ProjectTask | null; stageId: string | null }>>;
  onEditStage: (initial: ProjectStage) => void;
  onDeleteStage: (id: string) => Promise<void>;
  onAddTask: () => void;
  onToggleSubtask: (taskId: string) => void;
}) {
  const { state } = useProjectStore();
  const tasks = state.tasks.filter((t) => t.stage_id === stage.id).sort((a, b) => a.position - b.position);
  const done = tasks.filter((t) => t.status === "done").length;
  const total = tasks.length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  const statusLabels: Record<string, string> = {
    pending: "Pendiente",
    in_progress: "En curso",
    completed: "Completada",
    blocked: "Bloqueada",
  };

  return (
    <article className="panel overflow-hidden">
      <div className="border-b border-border px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FolderIcon className="h-4 w-4 text-primary" />
          <span className="font-semibold text-foreground">{stage.name}</span>
          <span
            className={cn(
              "rounded-full border px-2 py-0.5 font-mono text-[9px]",
              stage.status === "completed"
                ? "border-success/40 bg-success/15 text-success"
                : stage.status === "in_progress"
                  ? "border-primary/40 bg-primary/15 text-primary"
                  : stage.status === "blocked"
                    ? "border-destructive/40 bg-destructive/15 text-destructive"
                    : "border-border bg-muted text-muted-foreground"
            )}
          >
            {statusLabels[stage.status] ?? stage.status}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onEditStage(stage)}
            className="flex h-7 w-7 items-center justify-center rounded border border-border text-muted-foreground hover:border-primary hover:text-primary"
            title="Editar etapa"
          >
            <PencilIcon className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteStage(stage.id)}
            className="flex h-7 w-7 items-center justify-center rounded border border-border text-muted-foreground hover:border-destructive hover:text-destructive"
            title="Eliminar etapa"
          >
            <TrashIcon className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="px-5 py-3">
        {stage.description ? (
          <p className="text-xs text-muted-foreground mb-3">{stage.description}</p>
        ) : null}
        <div className="space-y-2">
          <div className="flex justify-between items-center mb-1">
            <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
              Tareas ({done} de {total} completadas)
            </span>
            <span className="font-mono text-xs font-semibold text-foreground">{pct}%</span>
          </div>
          <ProgressBar value={pct} />
        </div>
      </div>

      <div className="divide-y divide-border/70">
        {tasks.length === 0 ? (
          <div className="px-5 py-4">
            <p className="text-xs text-muted-foreground">Sin tareas en esta etapa.</p>
            <button
              type="button"
              onClick={onAddTask}
              className="mt-2 inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-primary hover:text-secondary"
            >
              <PlusIcon className="h-3 w-3" /> Agregar tarea
            </button>
          </div>
        ) : (
          tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              projectId={projectId}
              setState={setState}
              setTaskDialog={setTaskDialog}
              onEditTask={(initial: ProjectTask) => {
                setTaskDialog({ open: true, initial, stageId: task.stage_id });
              }}
              onDeleteTask={async (id: string) => {
                if (!window.confirm(`¿Eliminar la tarea "${task.title}"?`)) return;
                setState((current) => ({
                  ...current,
                  tasks: current.tasks.filter((t) => t.id !== id),
                  subtasks: current.subtasks.filter((s) => s.task_id !== id),
                }));
              }}
              onToggleSubtask={onToggleSubtask}
              openSubtask={task.id}
            />
          ))
        )}
      </div>

      <div className="border-t border-border px-5 py-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onAddTask}
          className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground hover:text-primary"
        >
          <PlusIcon className="h-3 w-3" /> Nueva tarea
        </button>
      </div>
    </article>
  );
}

function TaskRow({
  task,
  projectId,
  setState,
  setTaskDialog,
  onEditTask,
  onDeleteTask,
  onToggleSubtask,
  openSubtask,
}: {
  task: ProjectTask;
  projectId: string;
  setState: React.Dispatch<React.SetStateAction<ReturnType<typeof useProjectStore>["state"]>>;
  setTaskDialog: React.Dispatch<React.SetStateAction<{ open: boolean; initial: ProjectTask | null; stageId: string | null }>>;
  onEditTask: (initial: ProjectTask) => void;
  onDeleteTask: (id: string) => Promise<void>;
  onToggleSubtask: (taskId: string) => void;
  openSubtask: string | null;
}) {
  const { state } = useProjectStore();
  const subtasks = state.subtasks.filter((s) => s.task_id === task.id);
  const subDone = subtasks.filter((s) => s.done).length;
  const subTotal = subtasks.length;

  const statusLabels: Record<string, string> = {
    todo: "Por hacer",
    in_progress: "En curso",
    blocked: "Bloqueada",
    done: "Hecha",
    cancelled: "Cancelada",
  };

  function toggleSubtask(sub: ProjectSubtask) {
    setState((current) => ({
      ...current,
      subtasks: current.subtasks.map((s) =>
        s.id === sub.id
          ? { ...s, done: !s.done, completed_at: !s.done ? new Date().toISOString() : null }
          : s
      ),
    }));
  }

  return (
    <div className="border-b border-border/70 last:border-0 px-5 py-3 hover:bg-primary/[0.02]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              "h-2 w-2 rounded-full",
              task.status === "done"
                ? "bg-success"
                : task.status === "in_progress"
                  ? "bg-primary"
                  : task.status === "blocked"
                    ? "bg-destructive"
                    : "bg-muted"
            )}
          />
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{task.title}</p>
            <p className="mt-0.5 text-[9px] text-muted-foreground truncate">
              {task.code ?? ""} · {statusLabels[task.status] ?? task.status} · {task.priority}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {openSubtask === task.id ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono text-muted-foreground">{subDone} de {subTotal}</span>
              <ProgressBar value={subTotal > 0 ? Math.round((subDone / subTotal) * 100) : 0} />
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => onToggleSubtask(task.id)}
            className="flex h-6 w-6 items-center justify-center rounded border border-border text-muted-foreground hover:border-primary hover:text-primary"
            title={openSubtask === task.id ? "Ocultar subtareas" : "Ver subtareas"}
          >
            {openSubtask === task.id ? (
              <span className="h-3 w-3 rotate-180">▾</span>
            ) : (
              <span className="h-3 w-3">▾</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onEditTask(task)}
            className="flex h-6 w-6 items-center justify-center rounded border border-border text-muted-foreground hover:border-primary hover:text-primary"
            title="Editar tarea"
          >
            <PencilIcon className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteTask(task.id)}
            className="flex h-6 w-6 items-center justify-center rounded border border-border text-muted-foreground hover:border-destructive hover:text-destructive"
            title="Eliminar tarea"
          >
            <TrashIcon className="h-3 w-3" />
          </button>
        </div>
      </div>

      {openSubtask === task.id && subtasks.length > 0 ? (
        <div className="mt-3 pl-8 space-y-2 border-l-2 border-border/50">
          {subtasks.map((sub) => (
            <div key={sub.id} className="flex items-center gap-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={sub.done}
                  onChange={() => toggleSubtask(sub)}
                  className="h-4 w-4 rounded border border-border accent-primary"
                />
                <span className={cn("text-foreground", sub.done && "line-through text-muted-foreground")}>
                  {sub.title}
                </span>
                {sub.estimated_hours != null && sub.estimated_hours > 0 ? (
                  <span className="ml-auto font-mono text-[9px] text-muted-foreground">{sub.estimated_hours}h</span>
                ) : null}
              </label>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
