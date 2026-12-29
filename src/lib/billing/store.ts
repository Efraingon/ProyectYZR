"use client";

import * as React from "react";
import {
  BILLING_STORAGE_KEY,
  createSeedBilling,
} from "@/lib/billing/seed";
import { DEMO_USER_ID } from "@/lib/constants";
import { useCurrentUserId, useRedisEnabled } from "@/components/user-scope";
import { loadBillingStateAction, saveBillingStateAction } from "@/app/actions/data";
import type {
  BillingState,
  DocumentLine,
  DocumentTotals,
  Invoice,
  InvoiceComputedStatus,
  Payment,
  ProjectBillingSummary,
  Quote,
} from "@/lib/billing/types";

export const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export const formatMoney = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

export const formatIntegerMoney = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value;
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(normalized));
}

export function formatMonth(value: string): string {
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value;
  return new Intl.DateTimeFormat("es-ES", { month: "short", year: "2-digit" }).format(
    new Date(normalized)
  );
}

export function todayISO(): string {
  const date = new Date();
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDaysISO(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function lineSubtotal(line: DocumentLine): number {
  return round2(line.quantity * line.unitPrice);
}

export function lineTax(line: DocumentLine): number {
  return round2((lineSubtotal(line) * line.taxRate) / 100);
}

export function documentTotals(lines: DocumentLine[]): DocumentTotals {
  const subtotal = round2(lines.reduce((acc, item) => acc + lineSubtotal(item), 0));
  const tax = round2(lines.reduce((acc, item) => acc + lineTax(item), 0));
  return { subtotal, tax, total: round2(subtotal + tax) };
}

export function paymentsForInvoice(payments: Payment[], invoiceId: string): Payment[] {
  return payments.filter((payment) => payment.invoiceId === invoiceId);
}

export function invoicePaidAmount(payments: Payment[], invoiceId: string): number {
  return round2(
    paymentsForInvoice(payments, invoiceId).reduce((acc, payment) => acc + payment.amount, 0)
  );
}

export function invoiceBalance(invoice: Invoice, payments: Payment[]): number {
  return round2(documentTotals(invoice.lines).total - invoicePaidAmount(payments, invoice.id));
}

export function invoiceDisplayStatus(
  invoice: Invoice,
  payments: Payment[],
  today = todayISO()
): InvoiceComputedStatus {
  if (invoice.status === "void") return "void";
  if (invoice.status === "draft") return "draft";

  const total = documentTotals(invoice.lines).total;
  const paid = invoicePaidAmount(payments, invoice.id);
  if (paid >= total - 0.01) return "paid";
  if (invoice.dueDate < today && total - paid > 0) return "overdue";
  if (paid > 0) return "partial";
  return "issued";
}

export function nextDocumentNumber(prefix: "FAC" | "COT", documents: { number: string }[]): string {
  const year = new Date().getFullYear();
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  const max = documents.reduce((acc, document) => {
    const match = pattern.exec(document.number);
    return match ? Math.max(acc, Number(match[1])) : acc;
  }, 0);
  return `${prefix}-${year}-${String(max + 1).padStart(4, "0")}`;
}

export function projectBillingSummary(
  state: BillingState,
  projectId: string,
  today = todayISO()
): ProjectBillingSummary {
  const invoices = state.invoices.filter(
    (invoice) => invoice.projectId === projectId && invoice.status !== "void"
  );
  const issuedInvoices = invoices.filter((invoice) => invoice.status === "issued");

  const invoiced = round2(
    issuedInvoices.reduce((acc, invoice) => acc + documentTotals(invoice.lines).total, 0)
  );
  const collected = round2(
    issuedInvoices.reduce((acc, invoice) => acc + invoicePaidAmount(state.payments, invoice.id), 0)
  );
  const overdue = round2(
    issuedInvoices.reduce((acc, invoice) => {
      if (invoice.dueDate >= today) return acc;
      return acc + Math.max(0, invoiceBalance(invoice, state.payments));
    }, 0)
  );
  const costs = round2(
    state.expenses
      .filter((expense) => expense.projectId === projectId)
      .reduce((acc, expense) => acc + expense.amount, 0)
  );
  const budget = round2(
    state.quotes
      .filter(
        (quote) =>
          quote.projectId === projectId &&
          (quote.status === "accepted" || quote.status === "converted")
      )
      .reduce((acc, quote) => acc + documentTotals(quote.lines).total, 0)
  );
  const margin = round2(invoiced - costs);
  const paidCount = issuedInvoices.filter(
    (invoice) => invoiceDisplayStatus(invoice, state.payments, today) === "paid"
  ).length;

  return {
    projectId,
    budget,
    invoiced,
    collected,
    pending: round2(invoiced - collected),
    costs,
    margin,
    marginPct: invoiced > 0 ? round2((margin / invoiced) * 100) : 0,
    invoiceCount: invoices.length,
    paidCount,
    overdue,
  };
}

export interface MonthlyBillingPoint {
  key: string;
  label: string;
  invoiced: number;
  collected: number;
}

export function monthlyBillingSeries(state: BillingState, months = 6): MonthlyBillingPoint[] {
  const now = new Date();
  const points = Array.from({ length: months }, (_, index) => {
    const offset = index - (months - 1);
    const date = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    return {
      key,
      label: new Intl.DateTimeFormat("es-ES", { month: "short" }).format(date),
      invoiced: 0,
      collected: 0,
    };
  });

  const index = new Map(points.map((point) => [point.key, point]));

  state.invoices.forEach((invoice) => {
    if (invoice.status !== "issued") return;
    const point = index.get(invoice.issueDate.slice(0, 7));
    if (!point) return;
    point.invoiced = round2(point.invoiced + documentTotals(invoice.lines).total);
  });

  state.payments.forEach((payment) => {
    const point = index.get(payment.date.slice(0, 7));
    if (!point) return;
    point.collected = round2(point.collected + payment.amount);
  });

  return points;
}

export function invoiceStatusDistribution(state: BillingState, today = todayISO()) {
  const counts: Record<InvoiceComputedStatus, number> = {
    draft: 0,
    issued: 0,
    partial: 0,
    paid: 0,
    overdue: 0,
    void: 0,
  };
  state.invoices.forEach((invoice) => {
    counts[invoiceDisplayStatus(invoice, state.payments, today)] += 1;
  });
  return counts;
}

export function topClients(state: BillingState, limit = 5) {
  const totals = new Map<string, number>();
  state.invoices.forEach((invoice) => {
    if (invoice.status !== "issued") return;
    const total = documentTotals(invoice.lines).total;
    totals.set(invoice.clientId, round2((totals.get(invoice.clientId) ?? 0) + total));
  });
  return [...totals.entries()]
    .map(([clientId, total]) => ({ clientId, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

/** Clave de localStorage específica del usuario (aislamiento por cuenta). */
function billingKey(userId: string | null): string {
  return userId ? `${BILLING_STORAGE_KEY}.${userId}` : BILLING_STORAGE_KEY;
}

/** Estado vacío (usuarios nuevos: empiezan sin registros). */
function emptyBillingState(): BillingState {
  return {
    version: 1,
    clients: [],
    products: [],
    quotes: [],
    invoices: [],
    payments: [],
    expenses: [],
  };
}

/** Estado inicial según el usuario: el demo recibe datos de ejemplo; el resto, vacío. */
function initialBillingState(userId: string | null): BillingState {
  return userId === DEMO_USER_ID ? createSeedBilling() : emptyBillingState();
}

export function readBillingState(userId: string | null): BillingState {
  if (typeof window === "undefined") return initialBillingState(userId);
  try {
    const raw = window.localStorage.getItem(billingKey(userId));
    if (!raw) return initialBillingState(userId);
    const parsed = JSON.parse(raw) as Partial<BillingState>;
    if (parsed.version !== 1) return initialBillingState(userId);
    return {
      version: 1,
      clients: parsed.clients ?? [],
      products: parsed.products ?? [],
      quotes: parsed.quotes ?? [],
      invoices: parsed.invoices ?? [],
      payments: parsed.payments ?? [],
      expenses: parsed.expenses ?? [],
    };
  } catch {
    return initialBillingState(userId);
  }
}

export function writeBillingState(userId: string | null, state: BillingState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(billingKey(userId), JSON.stringify(state));
  } catch {
    // Si el navegador bloquea localStorage, la sesión sigue funcionando en memoria.
  }
}

export function useBillingStore() {
  const userId = useCurrentUserId();
  const redisEnabled = useRedisEnabled();
  const [state, setState] = React.useState<BillingState>(() => initialBillingState(userId));
  const [hydrated, setHydrated] = React.useState(false);
  const syncedRef = React.useRef(false);
  const saveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hidratación: localStorage (síncrono) + Redis (async; el remoto tiene preferencia).
  React.useEffect(() => {
    setState(readBillingState(userId));
    setHydrated(true);
    syncedRef.current = false;
    if (!userId || !redisEnabled) {
      syncedRef.current = true;
      return;
    }
    let cancelled = false;
    loadBillingStateAction()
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
    writeBillingState(userId, state);
    if (!userId || !redisEnabled || !syncedRef.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveBillingStateAction(state).catch(() => {});
    }, 800);
  }, [state, hydrated, userId, redisEnabled]);

  const reset = React.useCallback(() => {
    const seed = initialBillingState(userId);
    setState(seed);
    writeBillingState(userId, seed);
    if (userId && redisEnabled) saveBillingStateAction(seed).catch(() => {});
  }, [userId, redisEnabled]);

  return { state, setState, hydrated, reset };
}

/** Versión de solo lectura para pantallas que solo resumen (p. ej. directorio de proyectos). */
export function useBillingSnapshot(): BillingState {
  const userId = useCurrentUserId();
  const [state, setState] = React.useState<BillingState>(() => initialBillingState(userId));
  React.useEffect(() => {
    setState(readBillingState(userId));
  }, [userId]);
  return state;
}

export function quoteIsConvertible(quote: Quote): boolean {
  return quote.status === "accepted";
}
