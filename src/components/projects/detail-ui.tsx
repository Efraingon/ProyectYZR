"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export { cn };

export function ProjectSection({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("panel overflow-hidden", className)}>{children}</section>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between border-b border-border px-5 py-3">
      <div>
        <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-foreground">
          {title}
        </h3>
        {subtitle ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <SectionActions>{actions}</SectionActions> : null}
    </div>
  );
}

export function SectionActions({ children }: { children?: React.ReactNode }) {
  return <div className="flex items-center gap-2">{children}</div>;
}

export function ProjectStatusPill({ status }: { status: string }) {
  const labels: Record<string, string> = {
    draft: "Borrador",
    pending: "Pendiente",
    active: "En curso",
    paused: "Pausado",
    completed: "Completado",
    cancelled: "Cancelado",
    archived: "Archivado",
  };
  const pills: Record<string, string> = {
    draft: "border-border bg-muted text-muted-foreground",
    pending: "border-accent/40 bg-accent/15 text-accent",
    active: "border-primary/40 bg-primary/15 text-primary",
    paused: "border-warning/40 bg-warning/15 text-warning",
    completed: "border-success/40 bg-success/15 text-success",
    cancelled: "border-destructive/40 bg-destructive/15 text-destructive",
    archived: "border-border bg-background-deep text-muted-foreground",
  };
  return (
    <span
      className={cn(
        "rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider",
        pills[status] ?? "border-border bg-muted text-muted-foreground"
      )}
    >
      {labels[status] ?? status}
    </span>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center px-5 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--hairline)] bg-card text-primary">
        <span className="h-6 w-6">📋</span>
      </span>
      <p className="mt-3 text-sm text-foreground">{message}</p>
    </div>
  );
}

export function KpiCardSmall({
  label,
  value,
  hint,
  color,
}: {
  label: string;
  value: string;
  hint: string;
  color: string;
}) {
  return (
    <div className={cn("rounded-lg border border-[var(--hairline)] bg-background-deep p-4", color)}>
      <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-xs font-semibold text-foreground">{value}</p>
      <p className="mt-1 font-mono text-[8px] uppercase tracking-wider text-muted-foreground">{hint}</p>
    </div>
  );
}

export function ProgressBar({ value, max = 100, color = "bg-primary" }: { value: number; max?: number; color?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full rounded-full transition-all duration-300", color)} style={{ width: `${pct}%` }} />
    </div>
  );
}
