"use client";

import * as React from "react";
import { useProjectStore } from "@/lib/projects/store";
import { useBillingSnapshot } from "@/lib/billing/store";
import type { ProjectBudget, BudgetKind, BudgetStatus } from "@/lib/projects/types";
import { ProjectSection, SectionHeader, SectionActions, EmptyState, cn } from "@/components/projects/detail-ui";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  CoinsIcon,
  PieIcon,
} from "@/components/ui/icons";

export function BudgetList({ projectId }: { projectId: string }) {
  const { state, setState, hydrated } = useProjectStore();
  const billing = useBillingSnapshot();

  if (!hydrated) return null;

  const budgets = state.budgets.filter((b) => b.project_id === projectId).sort((a, b) => b.version - a.version);
  const approved = budgets.find((b) => b.status === "approved");

  const kindLabels: Record<BudgetKind, string> = {
    labor: "Mano de obra",
    expense: "Gasto",
    milestone: "Hito",
    fixed_fee: "Precio fijo",
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Presupuesto del proyecto"
        subtitle="Versiones de presupuesto con ítems de mano de obra, gastos, hitos y precio fijo. Solo una versión puede estar aprobada a la vez."
        actions={
          <button
            type="button"
            className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary"
          >
            <PlusIcon className="h-3.5 w-3.5" /> Nueva versión
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-[var(--hairline)] bg-background-deep p-4">
          <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Presupuesto aprobado</p>
          <p className="mt-1 font-mono text-lg font-semibold text-foreground">
            ${approved?.total_amount?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? "0.00"}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--hairline)] bg-background-deep p-4">
          <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Versiones</p>
          <p className="mt-1 font-mono text-lg font-semibold text-foreground">{budgets.length}</p>
        </div>
        <div className="rounded-lg border border-[var(--hairline)] bg-background-deep p-4">
          <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Estado</p>
          <p className="mt-1 font-mono text-lg font-semibold">
            <span
              className={cn(
                "font-semibold",
                approved ? "text-success" : "text-muted-foreground"
              )}
            >
              {approved ? "Aprobado" : "Sin aprobar"}
            </span>
          </p>
        </div>
      </div>

      {budgets.length === 0 ? (
        <EmptyState message="Todavía no hay versiones de presupuesto para este proyecto." />
      ) : (
        <div className="space-y-3">
          {budgets.map((budget) => (
            <BudgetRow
              key={budget.id}
              budget={budget}
              kindLabels={kindLabels}
              isApproved={budget.status === "approved"}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function BudgetRow({
  budget,
  kindLabels,
  isApproved,
}: {
  budget: ProjectBudget;
  kindLabels: Record<BudgetKind, string>;
  isApproved: boolean;
}) {
  return (
    <article className="panel overflow-hidden">
      <div className="border-b border-border px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <CoinsIcon className="h-4 w-4 text-accent" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">
              Versión {budget.version}
              {isApproved ? " · Aprobada" : budget.status === "draft" ? " · Borrador" : " · Superada"}
            </p>
            <p className="mt-0.5 text-[9px] text-muted-foreground truncate">
              {budget.notes ?? "Sin notas"} · {budget.created_at.slice(0, 10)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "rounded-full border px-2.5 py-1 font-mono text-[10px]",
              budget.status === "approved"
                ? "border-success/40 bg-success/15 text-success"
                : budget.status === "draft"
                  ? "border-border bg-muted text-muted-foreground"
                  : "border-border bg-background-deep text-muted-foreground line-through"
            )}
          >
            {budget.status === "approved" ? "Aprobado" : budget.status === "draft" ? "Borrador" : "Superada"}
          </span>
        </div>
      </div>

      <div className="px-5 py-3">
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Total</p>
            <p className="mt-1 font-mono text-sm font-semibold text-foreground">
              ${budget.total_amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
          <div>
            <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Mano de obra</p>
            <p className="mt-1 font-mono text-sm text-foreground">${budget.labor_amount.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}</p>
          </div>
          <div>
            <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Gastos</p>
            <p className="mt-1 font-mono text-sm text-destructive">${budget.expense_amount.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}</p>
          </div>
          <div>
            <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Contingencia</p>
            <p className="mt-1 font-mono text-sm text-foreground">{budget.contingency_pct}%</p>
          </div>
        </div>
      </div>
    </article>
  );
}
