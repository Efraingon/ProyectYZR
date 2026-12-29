"use client";

import * as React from "react";
import type {
  BillingState,
  DocumentLine,
  DocumentTotals,
  Invoice,
  Payment,
} from "@/lib/billing/types";
import type {
  BillingMode,
  BudgetKind,
  BudgetStatus,
  EmployeeCostRate,
  InvoiceMilestoneAllocation,
  InvoiceTimeAllocation,
  MilestoneStatus,
  Project,
  ProjectBudget,
  ProjectBudgetItem,
  ProjectFinancialSummary,
  ProjectLifecycleStatus,
  ProjectMilestone,
  ProjectStage,
  ProjectState,
  ProjectSubtask,
  ProjectTask,
  StageStatus,
  TaskStatus,
  Timesheet,
  TimesheetStatus,
} from "@/lib/projects/types";
import { createSeedProjectState as createSeedData } from "@/lib/projects/seed";
import { DEMO_USER_ID } from "@/lib/constants";
import { useCurrentUserId, useRedisEnabled } from "@/components/user-scope";
import { loadProjectStateAction, saveProjectStateAction } from "@/app/actions/data";
import {
  documentTotals,
  formatDate,
  formatMoney,
  invoiceBalance,
  invoicePaidAmount,
  invoiceDisplayStatus,
  nextDocumentNumber,
  paymentsForInvoice,
  projectBillingSummary,
  round2,
  todayISO,
  useBillingStore,
} from "@/lib/billing/store";

export const PROJECTS_STORAGE_KEY = "proyectyzr.projects.v1";

const pad = (part: number) => String(part).padStart(2, "0");
const iso = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

function newId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function todayISOProjects(): string {
  return todayISO();
}

export function addDaysISOProjects(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return iso(date);
}

/* ------------------------------------------------------------------ */
/* Valores por defecto                                                */
/* ------------------------------------------------------------------ */

const EMPTY_PROJECT: Project = {
  id: "",
  user_id: "",
  name: "",
  description: null,
  status: "draft",
  start_date: null,
  created_at: todayISO(),
  updated_at: undefined,
};

const EMPTY_STAGE: ProjectStage = {
  id: "",
  project_id: "",
  name: "",
  description: null,
  position: 0,
  status: "pending",
  planned_start: null,
  planned_end: null,
  actual_start: null,
  actual_end: null,
  weight: 0,
  created_at: todayISO(),
  updated_at: undefined,
};

const EMPTY_TASK: ProjectTask = {
  id: "",
  project_id: "",
  stage_id: null,
  code: null,
  title: "",
  description: null,
  status: "todo",
  priority: "medium",
  assignee_id: null,
  estimated_hours: 0,
  billable: true,
  start_date: null,
  due_date: null,
  completed_at: null,
  position: 0,
  created_at: todayISO(),
  updated_at: undefined,
};

const EMPTY_SUBTASK: ProjectSubtask = {
  id: "",
  task_id: "",
  title: "",
  done: false,
  assignee_id: null,
  estimated_hours: null,
  completed_at: null,
  position: 0,
  created_at: todayISO(),
};

const EMPTY_MILESTONE: ProjectMilestone = {
  id: "",
  project_id: "",
  stage_id: null,
  name: "",
  description: null,
  due_date: null,
  amount: 0,
  billing_percentage: null,
  status: "pending",
  completed_at: null,
  approved_at: null,
  approved_by: null,
  evidence_url: null,
  created_at: todayISO(),
  updated_at: undefined,
};

const EMPTY_TIMESHEET: Timesheet = {
  id: "",
  user_id: "",
  project_id: "",
  task_id: null,
  work_date: todayISO(),
  hours: 0,
  description: null,
  cost_rate_snapshot: 0,
  bill_rate_snapshot: 0,
  billable: true,
  status: "draft",
  submitted_at: null,
  approved_at: null,
  approved_by: null,
  rejected_reason: null,
  created_at: todayISO(),
  updated_at: undefined,
};

const EMPTY_BUDGET: ProjectBudget = {
  id: "",
  project_id: "",
  version: 1,
  status: "draft",
  currency: "USD",
  total_amount: 0,
  labor_amount: 0,
  expense_amount: 0,
  contingency_pct: 0,
  approved_by: null,
  approved_at: null,
  notes: null,
  created_at: todayISO(),
};

const EMPTY_BUDGET_ITEM: ProjectBudgetItem = {
  id: "",
  budget_id: "",
  kind: "labor",
  description: "",
  quantity: 1,
  unit: "hora",
  unit_cost: 0,
  unit_price: 0,
  tax_rate: 16,
  stage_id: null,
  milestone_id: null,
  position: 0,
  created_at: todayISO(),
};

const EMPTY_COST_RATE: EmployeeCostRate = {
  id: "",
  user_id: "",
  role: "",
  cost_per_hour: 0,
  bill_per_hour: 0,
  currency: "USD",
  valid_from: todayISO(),
  valid_to: null,
  created_at: todayISO(),
};

/* ------------------------------------------------------------------ */
/* Persistencia                                                       */
/* ------------------------------------------------------------------ */

/** Clave de localStorage específica del usuario (aislamiento por cuenta). */
function projectsKey(userId: string | null): string {
  return userId ? `${PROJECTS_STORAGE_KEY}.${userId}` : PROJECTS_STORAGE_KEY;
}

/** Estado vacío (usuarios nuevos: empiezan sin registros). */
function emptyProjectState(): ProjectState {
  return {
    version: 1,
    projects: [],
    stages: [],
    tasks: [],
    subtasks: [],
    milestones: [],
    timesheets: [],
    budgets: [],
    budget_items: [],
    cost_rates: [],
    milestone_allocations: [],
    time_allocations: [],
  };
}

/** Estado inicial según el usuario: el demo recibe datos de ejemplo; el resto, vacío. */
function initialProjectState(userId: string | null): ProjectState {
  return userId === DEMO_USER_ID ? createSeedData() : emptyProjectState();
}

export function readProjectState(userId: string | null): ProjectState {
  if (typeof window === "undefined") return initialProjectState(userId);
  try {
    const raw = window.localStorage.getItem(projectsKey(userId));
    if (!raw) return initialProjectState(userId);
    const parsed = JSON.parse(raw) as Partial<ProjectState>;
    if (parsed.version !== 1) return initialProjectState(userId);
    return {
      version: 1,
      projects: parsed.projects ?? [],
      stages: parsed.stages ?? [],
      tasks: parsed.tasks ?? [],
      subtasks: parsed.subtasks ?? [],
      milestones: parsed.milestones ?? [],
      timesheets: parsed.timesheets ?? [],
      budgets: parsed.budgets ?? [],
      budget_items: parsed.budget_items ?? [],
      cost_rates: parsed.cost_rates ?? [],
      milestone_allocations: parsed.milestone_allocations ?? [],
      time_allocations: parsed.time_allocations ?? [],
    };
  } catch {
    return initialProjectState(userId);
  }
}

export function writeProjectState(userId: string | null, state: ProjectState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(projectsKey(userId), JSON.stringify(state));
  } catch {
    // El navegador puede bloquear localStorage; la sesión sigue en memoria.
  }
}

export function useProjectStore() {
  const userId = useCurrentUserId();
  const redisEnabled = useRedisEnabled();
  const [state, setState] = React.useState<ProjectState>(() => initialProjectState(userId));
  const [hydrated, setHydrated] = React.useState(false);
  const syncedRef = React.useRef(false);
  const saveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hidratación: localStorage (síncrono) + Redis (async; el remoto tiene preferencia).
  React.useEffect(() => {
    setState(readProjectState(userId));
    setHydrated(true);
    syncedRef.current = false;
    if (!userId || !redisEnabled) {
      syncedRef.current = true;
      return;
    }
    let cancelled = false;
    loadProjectStateAction()
      .then((remote) => {
        if (!cancelled && remote) setState(remote);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) syncedRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, [userId, redisEnabled]);

  // Persistencia: localStorage (síncrono) + Redis (debounce, sólo tras cargar).
  React.useEffect(() => {
    if (!hydrated) return;
    writeProjectState(userId, state);
    if (!userId || !redisEnabled || !syncedRef.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveProjectStateAction(state).catch(() => {});
    }, 800);
  }, [state, hydrated, userId, redisEnabled]);

  const reset = React.useCallback(() => {
    const seed = initialProjectState(userId);
    setState(seed);
    writeProjectState(userId, seed);
    if (userId && redisEnabled) saveProjectStateAction(seed).catch(() => {});
  }, [userId, redisEnabled]);

  return { state, setState, hydrated, reset };
}

/** Versión de solo lectura para pantallas que solo resumen. */
export function useProjectSnapshot(): ProjectState {
  const userId = useCurrentUserId();
  const [state, setState] = React.useState<ProjectState>(() => initialProjectState(userId));
  React.useEffect(() => {
    setState(readProjectState(userId));
  }, [userId]);
  return state;
}

/* ------------------------------------------------------------------ */
/* Selectores                                                         */
/* ------------------------------------------------------------------ */

function byProject<T extends { project_id: string }>(items: T[], projectId: string): T[] {
  return items.filter((item) => item.project_id === projectId);
}

export function stagesOf(state: ProjectState, projectId: string): ProjectStage[] {
  return [...state.stages.filter((s) => s.project_id === projectId)].sort(
    (a, b) => a.position - b.position || (a.name < b.name ? -1 : 1)
  );
}

export function tasksOf(state: ProjectState, projectId: string): ProjectTask[] {
  return [...state.tasks.filter((t) => t.project_id === projectId)].sort(
    (a, b) => a.position - b.position || (a.title < b.title ? -1 : 1)
  );
}

export function subtasksOf(state: ProjectState, taskId: string): ProjectSubtask[] {
  return [...state.subtasks.filter((s) => s.task_id === taskId)].sort(
    (a, b) => a.position - b.position
  );
}

export function milestonesOf(state: ProjectState, projectId: string): ProjectMilestone[] {
  return [...state.milestones.filter((m) => m.project_id === projectId)].sort(
    (a, b) =>
      a.due_date && b.due_date ? a.due_date.localeCompare(b.due_date) :
      a.due_date ? -1 : b.due_date ? 1 : (a.name < b.name ? -1 : 1)
  );
}

export function timesheetsOf(state: ProjectState, projectId: string): Timesheet[] {
  return [...state.timesheets.filter((t) => t.project_id === projectId)].sort(
    (a, b) => (a.work_date < b.work_date ? 1 : -1)
  );
}

export function timesheetsOfTask(state: ProjectState, taskId: string): Timesheet[] {
  return [...state.timesheets.filter((t) => t.task_id === taskId)].sort(
    (a, b) => (a.work_date < b.work_date ? 1 : -1)
  );
}

export function approvedBudgetOf(state: ProjectState, projectId: string): ProjectBudget | null {
  const versions = state.budgets
    .filter((b) => b.project_id === projectId && b.status === "approved")
    .sort((a, b) => b.version - a.version);
  return versions.length ? versions[0] : null;
}

export function budgetItemsOf(state: ProjectState, budgetId: string): ProjectBudgetItem[] {
  return [...state.budget_items.filter((i) => i.budget_id === budgetId)].sort(
    (a, b) => a.position - b.position
  );
}

export function milestoneAllocationsFor(state: ProjectState, milestoneId: string): InvoiceMilestoneAllocation[] {
  return state.milestone_allocations.filter((a) => a.milestone_id === milestoneId);
}

export function timeAllocationsFor(state: ProjectState, timesheetId: string): InvoiceTimeAllocation[] {
  return state.time_allocations.filter((a) => a.timesheet_id === timesheetId);
}

export function isTimesheetInvoiced(state: ProjectState, timesheetId: string): boolean {
  return state.time_allocations.some((a) => a.timesheet_id === timesheetId);
}

export function milestoneInvoicedAmount(state: ProjectState, milestoneId: string): number {
  return round2(
    state.milestone_allocations
      .filter((a) => a.milestone_id === milestoneId)
      .reduce((acc, a) => acc + a.amount, 0)
  );
}

/* ------------------------------------------------------------------ */
/* Cálculo de costos y rentabilidad                                   */
/* ------------------------------------------------------------------ */

export function laborCost(state: ProjectState, projectId: string): number {
  const rows = state.timesheets.filter(
    (t) =>
      t.project_id === projectId &&
      (t.status === "approved" || t.status === "invoiced")
  );
  return round2(rows.reduce((acc, t) => acc + t.hours * t.cost_rate_snapshot, 0));
}

export function approvedHours(state: ProjectState, projectId: string): number {
  const rows = state.timesheets.filter(
    (t) =>
      t.project_id === projectId &&
      (t.status === "approved" || t.status === "invoiced")
  );
  return round2(rows.reduce((acc, t) => acc + t.hours, 0));
}

export function billableValue(state: ProjectState, projectId: string): number {
  const rows = state.timesheets.filter(
    (t) =>
      t.project_id === projectId &&
      t.billable &&
      (t.status === "approved" || t.status === "invoiced")
  );
  return round2(rows.reduce((acc, t) => acc + t.hours * t.bill_rate_snapshot, 0));
}

export function wipValue(state: ProjectState, projectId: string): number {
  const rows = state.timesheets.filter(
    (t) =>
      t.project_id === projectId &&
      t.billable &&
      t.status === "approved" &&
      !isTimesheetInvoiced(state, t.id)
  );
  return round2(rows.reduce((acc, t) => acc + t.hours * t.bill_rate_snapshot, 0));
}

export function milestoneFinancials(
  state: ProjectState,
  projectId: string
): { billed: number; pending: number; count: number } {
  const rows = state.milestones.filter((m) => m.project_id === projectId);
  const billed = round2(
    rows.reduce((acc, m) => acc + milestoneInvoicedAmount(state, m.id), 0)
  );
  const pending = round2(
    rows.reduce((acc, m) => acc + Math.max(0, m.amount - milestoneInvoicedAmount(state, m.id)), 0)
  );
  return { billed, pending, count: rows.length };
}

/** Resumen financiero completo: cruza facturación (localStorage) con horas y
 * hitos del proyecto. Usado en la vista de detalle de proyecto. */
export function projectFinancialSummary(
  projectState: ProjectState,
  billingState: BillingState,
  projectId: string
): ProjectFinancialSummary {
  const project =
    projectState.projects.find((p) => p.id === projectId) ??
    ({ id: projectId, name: "Proyecto" } as Project);
  const summary = projectBillingSummary(billingState, projectId);

  const lc = laborCost(projectState, projectId);
  const ec = summary.costs; // gastos imputados (Expenses de facturación)
  const direct = round2(lc + ec);
  const ah = approvedHours(projectState, projectId);
  const bv = billableValue(projectState, projectId);
  const wip = wipValue(projectState, projectId);
  const mf = milestoneFinancials(projectState, projectId);

  const invoiced = summary.invoiced;
  const margin = round2(invoiced - direct);
  const marginPct = invoiced > 0 ? round2((margin / invoiced) * 100) : 0;

  return {
    project_id: projectId,
    project_name: project.name ?? "Proyecto",
    status: project.status,
    billing_mode: project.billing_mode ?? "fixed_price",
    currency: project.currency ?? "USD",
    budget_amount: round2(project.budget_amount ?? summary.budget),
    invoiced,
    collected: summary.collected,
    pending: summary.pending,
    overdue: summary.overdue,
    invoice_count: summary.invoiceCount,
    paid_count: summary.paidCount,
    labor_cost: lc,
    expense_cost: ec,
    direct_cost: direct,
    margin,
    margin_pct: marginPct,
    approved_hours: ah,
    billable_value: bv,
    wip,
    milestone_billed: mf.billed,
    milestone_pending: mf.pending,
  };
}

/* ------------------------------------------------------------------ */
/* Helpers de creación (formas de entrada para los diálogos)          */
/* ------------------------------------------------------------------ */

export interface StageInput {
  project_id: string;
  name: string;
  description: string | null;
  status: StageStatus;
  position: number;
  planned_start: string | null;
  planned_end: string | null;
  weight: number;
}

export interface TaskInput {
  project_id: string;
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
  position: number;
}

export interface SubtaskInput {
  task_id: string;
  title: string;
  done: boolean;
  assignee_id: string | null;
  estimated_hours: number | null;
  position: number;
}

export interface MilestoneInput {
  project_id: string;
  stage_id: string | null;
  name: string;
  description: string | null;
  due_date: string | null;
  amount: number;
  billing_percentage: number | null;
  status: MilestoneStatus;
}

export interface TimesheetInput {
  user_id: string;
  project_id: string;
  task_id: string | null;
  work_date: string;
  hours: number;
  description: string | null;
  cost_rate_snapshot: number;
  bill_rate_snapshot: number;
  billable: boolean;
}

export interface BudgetInput {
  project_id: string;
  version: number;
  status: BudgetStatus;
  currency: string;
  total_amount: number;
  labor_amount: number;
  expense_amount: number;
  contingency_pct: number;
  notes: string | null;
}

export interface BudgetItemInput {
  budget_id: string;
  kind: BudgetKind;
  description: string;
  quantity: number;
  unit: string;
  unit_cost: number;
  unit_price: number;
  tax_rate: number;
  stage_id: string | null;
  milestone_id: string | null;
  position: number;
}

export interface ProjectInput {
  user_id: string;
  name: string;
  description: string | null;
  status: ProjectLifecycleStatus | string;
  start_date: string | null;
  code: string | null;
  client_id: string | null;
  billing_mode: BillingMode;
  currency: string;
  budget_amount: number;
}

/* ------------------------------------------------------------------ */
/* Acciones de escritura                                              */
/* ------------------------------------------------------------------ */

export function saveProject(values: ProjectInput, initial: Project | null): Project {
  const now = todayISO();
  if (initial) {
    const updated: Project = {
      ...initial,
      name: values.name.trim(),
      description: values.description,
      status: values.status,
      start_date: values.start_date,
      code: values.code,
      client_id: values.client_id,
      billing_mode: values.billing_mode,
      currency: values.currency,
      budget_amount: values.budget_amount,
      updated_at: now,
    };
    return updated;
  }
  const project: Project = {
    ...EMPTY_PROJECT,
    id: newId("prj"),
    user_id: values.user_id,
    name: values.name.trim(),
    description: values.description,
    status: values.status,
    start_date: values.start_date,
    code: values.code,
    client_id: values.client_id,
    billing_mode: values.billing_mode,
    currency: values.currency,
    budget_amount: values.budget_amount,
    created_at: now,
    updated_at: now,
  };
  return project;
}

export function saveStage(values: StageInput, initial: ProjectStage | null): ProjectStage {
  const now = todayISO();
  if (initial) {
    return { ...initial, ...values, updated_at: now };
  }
  return { ...EMPTY_STAGE, id: newId("pst"), created_at: now, updated_at: now, ...values };
}

export function saveTask(values: TaskInput, initial: ProjectTask | null): ProjectTask {
  const now = todayISO();
  if (initial) {
    return { ...initial, ...values, updated_at: now } as unknown as ProjectTask;
  }
  return { ...EMPTY_TASK, id: newId("tsk"), created_at: now, updated_at: now, ...values } as unknown as ProjectTask;
}

export function saveSubtask(values: SubtaskInput, initial: ProjectSubtask | null): ProjectSubtask {
  const now = todayISO();
  if (initial) {
    return { ...initial, ...values };
  }
  return { ...EMPTY_SUBTASK, id: newId("sub"), created_at: now, ...values };
}

export function saveMilestone(values: MilestoneInput, initial: ProjectMilestone | null): ProjectMilestone {
  const now = todayISO();
  if (initial) {
    return { ...initial, ...values, updated_at: now };
  }
  return { ...EMPTY_MILESTONE, id: newId("mls"), created_at: now, updated_at: now, ...values };
}

export function saveTimesheet(values: TimesheetInput, initial: Timesheet | null): Timesheet {
  const now = todayISO();
  if (initial) {
    return { ...initial, ...values, updated_at: now };
  }
  return { ...EMPTY_TIMESHEET, id: newId("tms"), created_at: now, updated_at: now, ...values };
}

export function saveBudget(values: BudgetInput, initial: ProjectBudget | null): ProjectBudget {
  const now = todayISO();
  if (initial) {
    return { ...initial, ...values };
  }
  return { ...EMPTY_BUDGET, id: newId("bgt"), created_at: now, ...values };
}

export function saveBudgetItem(values: BudgetItemInput, initial: ProjectBudgetItem | null): ProjectBudgetItem {
  const now = todayISO();
  if (initial) {
    return { ...initial, ...values };
  }
  return { ...EMPTY_BUDGET_ITEM, id: newId("bgi"), created_at: now, ...values };
}

/* ------------------------------------------------------------------ */
/* Mutaciones de estado (aplicadas sobre ProjectState)                */
/* ------------------------------------------------------------------ */

export function applySaveProject(state: ProjectState, project: Project): ProjectState {
  return {
    ...state,
    projects: state.projects.map((p) => (p.id === project.id ? project : p)).concat(
      state.projects.some((p) => p.id === project.id) ? [] : [project]
    ),
  };
}

export function applySaveStage(state: ProjectState, stage: ProjectStage): ProjectState {
  return {
    ...state,
    stages: state.stages.map((s) => (s.id === stage.id ? stage : s)).concat(
      state.stages.some((s) => s.id === stage.id) ? [] : [stage]
    ),
  };
}

export function applySaveTask(state: ProjectState, task: ProjectTask): ProjectState {
  return {
    ...state,
    tasks: state.tasks.map((t) => (t.id === task.id ? task : t)).concat(
      state.tasks.some((t) => t.id === task.id) ? [] : [task]
    ),
  };
}

export function applySaveSubtask(state: ProjectState, subtask: ProjectSubtask): ProjectState {
  return {
    ...state,
    subtasks: state.subtasks.map((s) => (s.id === subtask.id ? subtask : s)).concat(
      state.subtasks.some((s) => s.id === subtask.id) ? [] : [subtask]
    ),
  };
}

export function applySaveMilestone(state: ProjectState, milestone: ProjectMilestone): ProjectState {
  return {
    ...state,
    milestones: state.milestones.map((m) => (m.id === milestone.id ? milestone : m)).concat(
      state.milestones.some((m) => m.id === milestone.id) ? [] : [milestone]
    ),
  };
}

export function applySaveTimesheet(state: ProjectState, timesheet: Timesheet): ProjectState {
  return {
    ...state,
    timesheets: state.timesheets.map((t) => (t.id === timesheet.id ? timesheet : t)).concat(
      state.timesheets.some((t) => t.id === timesheet.id) ? [] : [timesheet]
    ),
  };
}

type ArrayKeyOf<T> = {
  [K in keyof T]: T[K] extends { id: string }[] ? K : never;
}[keyof T];

export function applyRemove<T extends { id: string }>(
  state: ProjectState,
  key: ArrayKeyOf<ProjectState>,
  id: string
): ProjectState {
  return {
    ...state,
    [key]: (state[key] as unknown as T[]).filter((item) => item.id !== id),
  };
}

/* ------------------------------------------------------------------ */
/* Flujo de facturación: convertir hitos y horas en factura borrador  */
/* ------------------------------------------------------------------ */

/** Crea una factura borrador en el estado de facturación a partir de hitos
 * aprobados y devuelve la factura creada (sin emitir). */
export function createInvoiceFromMilestones(
  state: BillingState,
  projectState: ProjectState,
  {
    projectId,
    clientId,
    issueDate,
    dueDate,
    milestoneIds,
  }: {
    projectId: string;
    clientId: string;
    issueDate: string;
    dueDate: string;
    milestoneIds: string[];
  }
): { invoice: DocumentLine[]; allocations: InvoiceMilestoneAllocation[] } {
  const milestones = milestoneIds
    .map((id) => projectState.milestones.find((m) => m.id === id))
    .filter((m): m is ProjectMilestone => {
      if (!m) return false;
      return m.status === "approved";
    });

  const lines: DocumentLine[] = milestones.map((m) => ({
    id: newId("line"),
    productId: null,
    description: `Hito: ${m.name}${m.description ? ` — ${m.description}` : ""}`,
    quantity: 1,
    unitPrice: m.amount,
    taxRate: 16,
  }));

  const allocations: InvoiceMilestoneAllocation[] = milestones.map((m) => ({
    invoice_id: "", // se rellena al guardar la factura
    milestone_id: m.id,
    amount: m.amount,
    created_at: todayISO(),
  }));

  return { invoice: lines, allocations };
}

/** Crea líneas de factura a partir de horas aprobadas y facturables. */
export function createInvoiceLinesFromTimesheets(
  projectState: ProjectState,
  {
    projectId,
    timesheetIds,
  }: { projectId: string; timesheetIds: string[] }
): { lines: DocumentLine[]; allocations: InvoiceTimeAllocation[] } {
  const timesheets = timesheetIds
    .map((id) => projectState.timesheets.find((t) => t.id === id))
    .filter((t): t is Timesheet => {
      if (!t) return false;
      return t.project_id === projectId && t.billable && t.status === "approved";
    });

  const lines: DocumentLine[] = timesheets.map((t) => ({
    id: newId("line"),
    productId: null,
    description: `Horas — ${t.description || "Trabajo realizado"}${t.task_id ? ` (tarea)` : ""}`,
    quantity: t.hours,
    unitPrice: t.bill_rate_snapshot,
    taxRate: 16,
  }));

  const allocations: InvoiceTimeAllocation[] = timesheets.map((t) => ({
    invoice_id: "", // se rellena al guardar la factura
    timesheet_id: t.id,
    amount: round2(t.hours * t.bill_rate_snapshot),
    created_at: todayISO(),
  }));

  return { lines, allocations };
}
