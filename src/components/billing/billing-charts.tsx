"use client";

import { cn } from "@/lib/utils";
import { formatIntegerMoney, formatMoney } from "@/lib/billing/store";
import type { MonthlyBillingPoint } from "@/lib/billing/store";
import type { InvoiceComputedStatus } from "@/lib/billing/types";
import { INVOICE_STATUS_META } from "@/components/billing/billing-meta";

export function MonthlyBillingChart({ data }: { data: MonthlyBillingPoint[] }) {
  const max = Math.max(1, ...data.flatMap((point) => [point.invoiced, point.collected]));

  return (
    <section className="panel p-5" aria-label="Facturación mensual">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-foreground">Facturación mensual</h3>
          <p className="mt-1 text-xs text-muted-foreground">Emitido vs. cobrado en los últimos 6 meses.</p>
        </div>
        <div className="flex items-center gap-4 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-primary" /> Emitido
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-success" /> Cobrado
          </span>
        </div>
      </div>

      <div className="mt-6 flex h-48 items-end gap-3 border-b border-border pb-2 sm:gap-5">
        {data.map((point) => {
          const invoicedHeight = Math.max(3, (point.invoiced / max) * 100);
          const collectedHeight = Math.max(3, (point.collected / max) * 100);
          return (
            <div key={point.key} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-2">
              <div
                className="flex w-full max-w-[52px] items-end justify-center gap-1"
                title={`${point.label}: emitido ${formatMoney(point.invoiced)} · cobrado ${formatMoney(point.collected)}`}
              >
                <div
                  className="w-1/2 rounded-t-sm bg-primary/80 transition-all group-hover:bg-primary"
                  style={{ height: `${invoicedHeight}%` }}
                />
                <div
                  className="w-1/2 rounded-t-sm bg-success/70 transition-all group-hover:bg-success"
                  style={{ height: `${collectedHeight}%` }}
                />
              </div>
              <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                {point.label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
        <span>Máximo {formatIntegerMoney(max)}</span>
        <span>Actualizado en vivo</span>
      </div>
    </section>
  );
}

const DONUT_COLORS: Record<InvoiceComputedStatus, string> = {
  draft: "#64748B",
  issued: "#8B5CF6",
  partial: "#F59E0B",
  paid: "#22C55E",
  overdue: "#EF4444",
  void: "#334155",
};

const ORDER: InvoiceComputedStatus[] = ["paid", "partial", "issued", "overdue", "draft", "void"];

export function InvoiceStatusDonut({
  counts,
  className,
}: {
  counts: Record<InvoiceComputedStatus, number>;
  className?: string;
}) {
  const total = ORDER.reduce((acc, status) => acc + counts[status], 0);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <section className={cn("panel p-5", className)} aria-label="Estado de las facturas">
      <div>
        <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-foreground">Estado de facturas</h3>
        <p className="mt-1 text-xs text-muted-foreground">Distribución de la cartera por cobrar.</p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-6">
        <div className="relative h-[148px] w-[148px] shrink-0">
          <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label={`${total} facturas`}>
            <circle cx="70" cy="70" r={radius} fill="none" stroke="hsl(var(--muted))" strokeWidth="14" />
            {ORDER.map((status) => {
              const value = counts[status];
              if (value === 0) return null;
              const length = (value / Math.max(1, total)) * circumference;
              const circle = (
                <circle
                  key={status}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={DONUT_COLORS[status]}
                  strokeWidth="14"
                  strokeDasharray={`${length} ${circumference - length}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              );
              offset += length;
              return circle;
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-3xl font-semibold text-foreground">{total}</span>
            <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Facturas</span>
          </div>
        </div>

        <ul className="min-w-0 flex-1 space-y-2">
          {ORDER.map((status) => (
            <li key={status} className="flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-2 text-muted-foreground">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: DONUT_COLORS[status] }} />
                {INVOICE_STATUS_META[status].label}
              </span>
              <span className="font-mono text-foreground">{counts[status]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
