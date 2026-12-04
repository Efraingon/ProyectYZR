/** Shared domain types for ProyectYZR. */

export type ProjectStatus = "pending" | "active" | "completed" | "archived";
export type ProjectLifecycleStatus =
  | "draft"
  | "pending"
  | "active"
  | "paused"
  | "completed"
  | "cancelled"
  | "archived";
export type BillingMode = "fixed_price" | "milestones" | "time_materials" | "mixed";

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  status: ProjectStatus | string;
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

export interface ProjectActivity {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  completed: boolean;
  created_at: string;
  updated_at?: string;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  created_at: string;
}
