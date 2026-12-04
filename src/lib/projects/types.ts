/** Dominio de gestión operativa de proyectos (etapas, tareas, hitos, horas, presupuesto).
 *
 * Las columnas siguen el nombre en snake_case del DDL de
 * `supabase/projects_module_schema.sql` para que, cuando se apliquen las tablas
 * remotas, la migración sea directa. Mientras tanto, el MVP las persiste en
 * localStorage (igual que el módulo de facturación).
 */

export type ProjectLifecycleStatus =
  | "draft"
  | "pending"
  | "active"
  | "paused"
  | "completed"
  | "cancelled"
  | "archived";

export type BillingMode = "fixed_price" | "milestones" | "time_materials" | "mixed";

export type TaskStatus = "todo" | "in_progress" | "blocked" | "done" | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "critical";
export type StageStatus = "pending" | "in_progress" | "completed" | "blocked";
export type MilestoneStatus = "pending" | "in_progress" | "completed" | "approved" | "invoiced" | "cancelled";
export type TimesheetStatus = "draft" | "submitted" | "approved" | "rejected" | "invoiced";
export type BudgetKind = "labor" | "expense" | "milestone" | "fixed_fee";
export type BudgetStatus = "draft" | "approved" | "superseded";

/** Extiende el proyecto base de src/lib/types.ts con los campos del módulo de gestión.
 * Los campos nuevos son opcionales para conservar compatibilidad con los proyectos
 * ya leídos de Supabase (que aún no tienen las columnas extendidas). */
export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  status: ProjectLifecycleStatus | string;
  start_date: string | null;
  created_at: string;
  updated_at?: string;

  code?: string | null;
  client_id?: string | null;
  source_quote_id?: string | null;
  manager_id?: string | null;
  billing_mode?: BillingMode;
  currency?: string;
  budget_amount?: number;
  end_date?: string | null;
  closed_at?: string | null;
}

/** Etapa de ejecución dentro de un proyecto. */
export interface ProjectStage {
  id: string;
  project_id: string;
  name: string;
  description: string | null;
  position: number;
  status: StageStatus;
  planned_start: string | null;
  planned_end: string | null;
  actual_start: string | null;
  actual_end: string | null;
  weight: number;
  created_at: string;
  updated_at?: string;
}

/** Tarea vinculada (opcionalmente) a una etapa. */
export interface ProjectTask {
  id: string;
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
  completed_at: string | null;
  position: number;
  created_at: string;
  updated_at?: string;
}

/** Subtarea / ítem de checklist de una tarea. */
export interface ProjectSubtask {
  id: string;
  task_id: string;
  title: string;
  done: boolean;
  assignee_id: string | null;
  estimated_hours: number | null;
  completed_at: string | null;
  position: number;
  created_at: string;
}

/** Hito entregable y facturable de un proyecto. */
export interface ProjectMilestone {
  id: string;
  project_id: string;
  stage_id: string | null;
  name: string;
  description: string | null;
  due_date: string | null;
  amount: number;
  billing_percentage: number | null;
  status: MilestoneStatus;
  completed_at: string | null;
  approved_at: string | null;
  approved_by: string | null;
  evidence_url: string | null;
  created_at: string;
  updated_at?: string;
}

/** Registro de horas (timesheet) con snapshot de tarifa de costo y venta. */
export interface Timesheet {
  id: string;
  user_id: string;
  project_id: string;
  task_id: string | null;
  work_date: string;
  hours: number;
  description: string | null;
  cost_rate_snapshot: number;
  bill_rate_snapshot: number;
  billable: boolean;
  status: TimesheetStatus;
  submitted_at: string | null;
  approved_at: string | null;
  approved_by: string | null;
  rejected_reason: string | null;
  created_at: string;
  updated_at?: string;
}

/** Versión de presupuesto de un proyecto. */
export interface ProjectBudget {
  id: string;
  project_id: string;
  version: number;
  status: BudgetStatus;
  currency: string;
  total_amount: number;
  labor_amount: number;
  expense_amount: number;
  contingency_pct: number;
  approved_by: string | null;
  approved_at: string | null;
  notes: string | null;
  created_at: string;
}

/** Ítem de una versión de presupuesto. */
export interface ProjectBudgetItem {
  id: string;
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
  created_at: string;
}

/** Tarifa de costo y venta de un empleado (categoria/rol). */
export interface EmployeeCostRate {
  id: string;
  user_id: string;
  role: string;
  cost_per_hour: number;
  bill_per_hour: number;
  currency: string;
  valid_from: string;
  valid_to: string | null;
  created_at: string;
}

/** Imputación de un hito a una factura (puente, sin duplicar datos del hito). */
export interface InvoiceMilestoneAllocation {
  invoice_id: string;
  milestone_id: string;
  amount: number;
  created_at: string;
}

/** Imputación de una hoja de horas a una factura (puente, sin duplicar datos). */
export interface InvoiceTimeAllocation {
  invoice_id: string;
  timesheet_id: string;
  amount: number;
  created_at: string;
}

/** Resumen financiero completo de un proyecto (costo real vs facturado). */
export interface ProjectFinancialSummary {
  project_id: string;
  project_name: string;
  status: string;
  billing_mode: BillingMode | string;
  currency: string;
  budget_amount: number;
  invoiced: number;
  collected: number;
  pending: number;
  overdue: number;
  invoice_count: number;
  paid_count: number;
  labor_cost: number;      // sum(hours × cost_rate_snapshot) de horas approved/invoiced
  expense_cost: number;    // gastos imputados al proyecto
  direct_cost: number;     // labor_cost + expense_cost
  margin: number;          // invoiced - direct_cost
  margin_pct: number;
  approved_hours: number;
  billable_value: number;  // sum(hours × bill_rate_snapshot) de horas billables approved/invoiced
  wip: number;             // horas approved billables aún no facturadas × tarifa de venta
  milestone_billed: number;
  milestone_pending: number;
}

/** Estado completo de la gestión de proyectos (persistido en localStorage). */
export interface ProjectState {
  version: 1;
  projects: Project[];
  stages: ProjectStage[];
  tasks: ProjectTask[];
  subtasks: ProjectSubtask[];
  milestones: ProjectMilestone[];
  timesheets: Timesheet[];
  budgets: ProjectBudget[];
  budget_items: ProjectBudgetItem[];
  cost_rates: EmployeeCostRate[];
  milestone_allocations: InvoiceMilestoneAllocation[];
  time_allocations: InvoiceTimeAllocation[];
}
