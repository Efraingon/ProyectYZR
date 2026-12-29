"use client";

import * as React from "react";
import {
  AlertIcon,
  ArrowRightIcon,
  BillingIcon,
  CalendarIcon,
  CheckIcon,
  ClientIcon,
  EyeIcon,
  FolderIcon,
  PaymentIcon,
  PencilIcon,
  PlusIcon,
  ProductIcon,
  QuoteIcon,
  ReceiptIcon,
  SearchIcon,
  TrashIcon,
  TrendingUpIcon,
  WalletIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import type { Project } from "@/lib/types";
import { useProjectSnapshot } from "@/lib/projects/store";
import type {
  BillingState,
  Client,
  DocumentLine,
  Expense,
  Invoice,
  InvoiceBaseStatus,
  InvoiceComputedStatus,
  Payment,
  Product,
  Quote,
  QuoteStatus,
} from "@/lib/billing/types";
import {
  documentTotals,
  formatDate,
  formatMoney,
  invoiceBalance,
  invoiceDisplayStatus,
  invoicePaidAmount,
  invoiceStatusDistribution,
  monthlyBillingSeries,
  nextDocumentNumber,
  paymentsForInvoice,
  projectBillingSummary,
  quoteIsConvertible,
  round2,
  todayISO,
  topClients,
  useBillingStore,
} from "@/lib/billing/store";
import {
  CLIENT_STATUS_LABEL,
  INVOICE_STATUS_META,
  PAYMENT_METHOD_LABEL,
  QUOTE_STATUS_META,
} from "@/components/billing/billing-meta";
import { InvoiceStatusDonut, MonthlyBillingChart } from "@/components/billing/billing-charts";
import {
  ClientDialog,
  DocumentDialog,
  ExpenseDialog,
  InvoiceDetailDialog,
  PaymentDialog,
  ProductDialog,
  type ClientInput,
  type DocumentInput,
  type ExpenseInput,
  type PaymentInput,
  type ProductInput,
  type SaveResult,
} from "@/components/billing/billing-dialogs";

type TabKey = "resumen" | "facturas" | "cotizaciones" | "clientes" | "catalogo" | "rentabilidad";

const TABS: { key: TabKey; label: string; icon: typeof BillingIcon }[] = [
  { key: "resumen", label: "Resumen", icon: BillingIcon },
  { key: "facturas", label: "Facturas", icon: ReceiptIcon },
  { key: "cotizaciones", label: "Cotizaciones", icon: QuoteIcon },
  { key: "clientes", label: "Clientes", icon: ClientIcon },
  { key: "catalogo", label: "Catálogo", icon: ProductIcon },
  { key: "rentabilidad", label: "Rentabilidad", icon: TrendingUpIcon },
];

const selectClass =
  "h-10 rounded-md border border-border bg-background-deep px-3 text-xs text-foreground outline-none transition-colors focus:border-primary";

interface InvoiceRow {
  invoice: Invoice;
  status: InvoiceComputedStatus;
  total: number;
  paid: number;
  balance: number;
  clientName: string;
  projectName: string | null;
}

interface QuoteRow {
  quote: Quote;
  total: number;
  clientName: string;
  projectName: string | null;
}

export function BillingWorkspace({
  initialProjectId = "all",
}: {
  initialProjectId?: string;
}) {
  const { state, setState, reset } = useBillingStore();
  // Proyectos del usuario actual (localStorage por usuario), no del servidor.
  const projects = useProjectSnapshot().projects as Project[];
  const [tab, setTab] = React.useState<TabKey>(initialProjectId !== "all" ? "facturas" : "resumen");
  const [search, setSearch] = React.useState("");
  const [invoiceStatus, setInvoiceStatus] = React.useState<"all" | InvoiceComputedStatus>("all");
  const [quoteStatus, setQuoteStatus] = React.useState<"all" | QuoteStatus>("all");
  const [projectFilter, setProjectFilter] = React.useState(initialProjectId);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; message: string } | null>(null);

  const [invoiceDialog, setInvoiceDialog] = React.useState<{ open: boolean; initial: Invoice | null }>({
    open: false,
    initial: null,
  });
  const [quoteDialog, setQuoteDialog] = React.useState<{ open: boolean; initial: Quote | null }>({
    open: false,
    initial: null,
  });
  const [clientDialog, setClientDialog] = React.useState<{ open: boolean; initial: Client | null }>({
    open: false,
    initial: null,
  });
  const [productDialog, setProductDialog] = React.useState<{ open: boolean; initial: Product | null }>({
    open: false,
    initial: null,
  });
  const [expenseDialog, setExpenseDialog] = React.useState<{
    open: boolean;
    initial: Expense | null;
    defaultProjectId?: string;
  }>({
    open: false,
    initial: null,
  });
  const [paymentInvoice, setPaymentInvoice] = React.useState<Invoice | null>(null);
  const [detailInvoice, setDetailInvoice] = React.useState<Invoice | null>(null);

  const notify = React.useCallback((message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    window.setTimeout(() => setToast(null), 4200);
  }, []);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const project = params.get("project");
    const requestedTab = params.get("tab") as TabKey | null;
    if (project) {
      setProjectFilter(project);
      setTab(requestedTab && TABS.some((item) => item.key === requestedTab) ? requestedTab : "facturas");
    }
  }, []);

  const clientsById = React.useMemo(
    () => new Map(state.clients.map((client) => [client.id, client])),
    [state.clients]
  );
  const projectsById = React.useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects]
  );
  const productsById = React.useMemo(
    () => new Map(state.products.map((product) => [product.id, product])),
    [state.products]
  );

  const today = todayISO();

  const kpis = React.useMemo(() => {
    const issued = state.invoices.filter((invoice) => invoice.status === "issued");
    const invoiced = round2(issued.reduce((acc, invoice) => acc + documentTotals(invoice.lines).total, 0));
    const collected = round2(
      issued.reduce((acc, invoice) => acc + invoicePaidAmount(state.payments, invoice.id), 0)
    );
    const receivable = round2(invoiced - collected);
    const overdue = round2(
      issued.reduce((acc, invoice) => {
        if (invoice.dueDate >= today) return acc;
        return acc + Math.max(0, invoiceBalance(invoice, state.payments));
      }, 0)
    );
    const overdueCount = issued.filter(
      (invoice) => invoice.dueDate < today && invoiceBalance(invoice, state.payments) > 0
    ).length;
    return { invoiced, collected, receivable, overdue, overdueCount, invoiceCount: issued.length };
  }, [state.invoices, state.payments, today]);

  const monthly = React.useMemo(() => monthlyBillingSeries(state), [state]);
  const distribution = React.useMemo(() => invoiceStatusDistribution(state, today), [state, today]);

  const invoiceRows: InvoiceRow[] = React.useMemo(
    () =>
      [...state.invoices]
        .sort((a, b) => (a.issueDate < b.issueDate ? 1 : -1))
        .map((invoice) => ({
          invoice,
          status: invoiceDisplayStatus(invoice, state.payments, today),
          total: documentTotals(invoice.lines).total,
          paid: invoicePaidAmount(state.payments, invoice.id),
          balance: invoiceBalance(invoice, state.payments),
          clientName: clientsById.get(invoice.clientId)?.name ?? "Cliente no encontrado",
          projectName: invoice.projectId ? projectsById.get(invoice.projectId)?.name ?? "Proyecto no encontrado" : null,
        })),
    [state.invoices, state.payments, clientsById, projectsById, today]
  );

  const quoteRows: QuoteRow[] = React.useMemo(
    () =>
      [...state.quotes]
        .sort((a, b) => (a.issueDate < b.issueDate ? 1 : -1))
        .map((quote) => ({
          quote,
          total: documentTotals(quote.lines).total,
          clientName: clientsById.get(quote.clientId)?.name ?? "Cliente no encontrado",
          projectName: quote.projectId ? projectsById.get(quote.projectId)?.name ?? "Proyecto no encontrado" : null,
        })),
    [state.quotes, clientsById, projectsById]
  );

  const filteredInvoices = React.useMemo(() => {
    const term = search.trim().toLowerCase();
    return invoiceRows.filter((row) => {
      if (invoiceStatus !== "all" && row.status !== invoiceStatus) return false;
      if (projectFilter !== "all" && row.invoice.projectId !== projectFilter) return false;
      if (!term) return true;
      return (
        row.invoice.number.toLowerCase().includes(term) ||
        row.clientName.toLowerCase().includes(term) ||
        (row.projectName ?? "").toLowerCase().includes(term)
      );
    });
  }, [invoiceRows, search, invoiceStatus, projectFilter]);

  const filteredQuotes = React.useMemo(() => {
    const term = search.trim().toLowerCase();
    return quoteRows.filter((row) => {
      if (quoteStatus !== "all" && row.quote.status !== quoteStatus) return false;
      if (projectFilter !== "all" && row.quote.projectId !== projectFilter) return false;
      if (!term) return true;
      return (
        row.quote.number.toLowerCase().includes(term) ||
        row.clientName.toLowerCase().includes(term) ||
        (row.projectName ?? "").toLowerCase().includes(term)
      );
    });
  }, [quoteRows, search, quoteStatus, projectFilter]);

  const recentInvoices = invoiceRows.slice(0, 5);
  const clientRanking = React.useMemo(() => {
    const ranking = topClients(state, 5);
    const max = Math.max(1, ...ranking.map((item) => item.total));
    return ranking.map((item) => ({
      ...item,
      name: clientsById.get(item.clientId)?.name ?? "Cliente no encontrado",
      width: (item.total / max) * 100,
    }));
  }, [state, clientsById]);

  /* ----------------------------- acciones ----------------------------- */

  function saveClient(values: ClientInput): Promise<SaveResult> {
    const duplicate = state.clients.find(
      (client) =>
        client.id !== clientDialog.initial?.id &&
        client.name.toLowerCase() === values.name.toLowerCase()
    );
    if (duplicate) return Promise.resolve({ ok: false, error: "Ya existe un cliente con ese nombre." });

    if (clientDialog.initial) {
      setState((current) => ({
        ...current,
        clients: current.clients.map((client) =>
          client.id === clientDialog.initial?.id ? { ...client, ...values } : client
        ),
      }));
      notify("Cliente actualizado.");
    } else {
      const client: Client = {
        ...values,
        id: `cli_${Date.now()}`,
        createdAt: todayISO(),
      };
      setState((current) => ({ ...current, clients: [client, ...current.clients] }));
      notify("Cliente creado.");
    }
    return Promise.resolve({ ok: true });
  }

  function deleteClient(client: Client) {
    const referenced =
      state.invoices.some((invoice) => invoice.clientId === client.id) ||
      state.quotes.some((quote) => quote.clientId === client.id);
    if (referenced) {
      notify("No se puede eliminar: el cliente tiene facturas o cotizaciones.", "error");
      return;
    }
    if (!window.confirm(`¿Eliminar el cliente ${client.name}?`)) return;
    setState((current) => ({
      ...current,
      clients: current.clients.filter((item) => item.id !== client.id),
    }));
    notify("Cliente eliminado.");
  }

  function saveProduct(values: ProductInput): Promise<SaveResult> {
    if (productDialog.initial) {
      setState((current) => ({
        ...current,
        products: current.products.map((product) =>
          product.id === productDialog.initial?.id ? { ...product, ...values } : product
        ),
      }));
      notify("Producto actualizado.");
    } else {
      const product: Product = { ...values, id: `prod_${Date.now()}` };
      setState((current) => ({ ...current, products: [product, ...current.products] }));
      notify("Producto creado.");
    }
    return Promise.resolve({ ok: true });
  }

  function deleteProduct(product: Product) {
    const referenced = [...state.invoices, ...state.quotes].some((document) =>
      document.lines.some((line) => line.productId === product.id)
    );
    if (referenced) {
      notify("No se puede eliminar: el producto se usa en documentos. Desactívalo.", "error");
      return;
    }
    if (!window.confirm(`¿Eliminar el producto ${product.name}?`)) return;
    setState((current) => ({
      ...current,
      products: current.products.filter((item) => item.id !== product.id),
    }));
    notify("Producto eliminado.");
  }

  function saveInvoice(input: DocumentInput): Promise<SaveResult> {
    const existing = input.id ? state.invoices.find((invoice) => invoice.id === input.id) : null;
    if (existing) {
      const paid = invoicePaidAmount(state.payments, existing.id);
      if (paid > 0) {
        return Promise.resolve({
          ok: false,
          error: "No se puede editar una factura que ya tiene pagos registrados.",
        });
      }
      const updated: Invoice = {
        ...existing,
        clientId: input.clientId,
        projectId: input.projectId,
        issueDate: input.issueDate,
        dueDate: input.secondaryDate,
        status: input.status as InvoiceBaseStatus,
        notes: input.notes,
        lines: input.lines,
      };
      setState((current) => ({
        ...current,
        invoices: current.invoices.map((invoice) => (invoice.id === updated.id ? updated : invoice)),
      }));
      notify("Factura actualizada.");
    } else {
      const invoice: Invoice = {
        id: `inv_${Date.now()}`,
        number: nextDocumentNumber("FAC", state.invoices),
        clientId: input.clientId,
        projectId: input.projectId,
        quoteId: null,
        issueDate: input.issueDate,
        dueDate: input.secondaryDate,
        status: input.status as InvoiceBaseStatus,
        notes: input.notes,
        lines: input.lines,
        createdAt: todayISO(),
      };
      setState((current) => ({ ...current, invoices: [invoice, ...current.invoices] }));
      notify(`Factura ${invoice.number} creada.`);
    }
    return Promise.resolve({ ok: true });
  }

  function deleteInvoice(invoice: Invoice) {
    if (invoice.status !== "draft") {
      notify("Solo se pueden eliminar facturas en borrador. Usa Anular para las emitidas.", "error");
      return;
    }
    if (!window.confirm(`¿Eliminar la factura ${invoice.number}?`)) return;
    setState((current) => ({
      ...current,
      invoices: current.invoices.filter((item) => item.id !== invoice.id),
      payments: current.payments.filter((payment) => payment.invoiceId !== invoice.id),
    }));
    if (detailInvoice?.id === invoice.id) setDetailInvoice(null);
    notify("Factura eliminada.");
  }

  function issueInvoice(invoice: Invoice) {
    setState((current) => ({
      ...current,
      invoices: current.invoices.map((item) =>
        item.id === invoice.id ? { ...item, status: "issued" as InvoiceBaseStatus } : item
      ),
    }));
    setDetailInvoice((current) =>
      current && current.id === invoice.id ? { ...current, status: "issued" as InvoiceBaseStatus } : current
    );
    notify(`Factura ${invoice.number} emitida.`);
  }

  function voidInvoice(invoice: Invoice) {
    if (state.payments.some((payment) => payment.invoiceId === invoice.id)) {
      notify("No se puede anular una factura con pagos registrados.", "error");
      return;
    }
    if (!window.confirm(`¿Anular la factura ${invoice.number}?`)) return;
    setState((current) => ({
      ...current,
      invoices: current.invoices.map((item) =>
        item.id === invoice.id ? { ...item, status: "void" as InvoiceBaseStatus } : item
      ),
    }));
    setDetailInvoice(null);
    notify("Factura anulada.");
  }

  function savePayment(input: PaymentInput): Promise<SaveResult> {
    const invoice = state.invoices.find((item) => item.id === input.invoiceId);
    if (!invoice) return Promise.resolve({ ok: false, error: "La factura ya no existe." });
    const payment: Payment = {
      ...input,
      id: `pay_${Date.now()}`,
      amount: round2(input.amount),
    };
    setState((current) => ({ ...current, payments: [payment, ...current.payments] }));
    notify(`Pago de ${formatMoney(payment.amount)} registrado.`);
    return Promise.resolve({ ok: true });
  }

  function saveQuote(input: DocumentInput): Promise<SaveResult> {
    const existing = input.id ? state.quotes.find((quote) => quote.id === input.id) : null;
    if (existing?.status === "converted") {
      return Promise.resolve({ ok: false, error: "Una cotización convertida ya no se puede editar." });
    }
    if (existing) {
      const updated: Quote = {
        ...existing,
        clientId: input.clientId,
        projectId: input.projectId,
        issueDate: input.issueDate,
        validUntil: input.secondaryDate,
        status: input.status as QuoteStatus,
        notes: input.notes,
        lines: input.lines,
      };
      setState((current) => ({
        ...current,
        quotes: current.quotes.map((quote) => (quote.id === updated.id ? updated : quote)),
      }));
      notify("Cotización actualizada.");
    } else {
      const quote: Quote = {
        id: `quote_${Date.now()}`,
        number: nextDocumentNumber("COT", state.quotes),
        clientId: input.clientId,
        projectId: input.projectId,
        issueDate: input.issueDate,
        validUntil: input.secondaryDate,
        status: input.status as QuoteStatus,
        notes: input.notes,
        lines: input.lines,
        createdAt: todayISO(),
      };
      setState((current) => ({ ...current, quotes: [quote, ...current.quotes] }));
      notify(`Cotización ${quote.number} creada.`);
    }
    return Promise.resolve({ ok: true });
  }

  function deleteQuote(quote: Quote) {
    if (quote.status === "converted") {
      notify("No se puede eliminar una cotización convertida.", "error");
      return;
    }
    if (!window.confirm(`¿Eliminar la cotización ${quote.number}?`)) return;
    setState((current) => ({
      ...current,
      quotes: current.quotes.filter((item) => item.id !== quote.id),
    }));
    notify("Cotización eliminada.");
  }

  function convertQuote(quote: Quote) {
    if (!quoteIsConvertible(quote)) {
      notify("Solo las cotizaciones aceptadas se pueden convertir en factura.", "error");
      return;
    }
    const invoice: Invoice = {
      id: `inv_${Date.now()}`,
      number: nextDocumentNumber("FAC", state.invoices),
      clientId: quote.clientId,
      projectId: quote.projectId,
      quoteId: quote.id,
      issueDate: todayISO(),
      dueDate: (() => {
        const date = new Date();
        date.setDate(date.getDate() + 30);
        const pad = (part: number) => String(part).padStart(2, "0");
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
      })(),
      status: "draft",
      notes: `Generada desde la cotización ${quote.number}.`,
      lines: quote.lines.map((line: DocumentLine) => ({ ...line, id: `line_${Date.now()}_${line.id}` })),
      createdAt: todayISO(),
    };
    setState((current) => ({
      ...current,
      quotes: current.quotes.map((item) =>
        item.id === quote.id ? { ...item, status: "converted" as QuoteStatus } : item
      ),
      invoices: [invoice, ...current.invoices],
    }));
    setDetailInvoice(invoice);
    setTab("facturas");
    notify(`Cotización convertida en ${invoice.number}.`);
  }

  function saveExpense(input: ExpenseInput): Promise<SaveResult> {
    if (expenseDialog.initial) {
      setState((current) => ({
        ...current,
        expenses: current.expenses.map((expense) =>
          expense.id === expenseDialog.initial?.id ? { ...expense, ...input } : expense
        ),
      }));
      notify("Costo actualizado.");
    } else {
      const expense: Expense = { ...input, id: `exp_${Date.now()}` };
      setState((current) => ({ ...current, expenses: [expense, ...current.expenses] }));
      notify("Costo registrado.");
    }
    return Promise.resolve({ ok: true });
  }

  function deleteExpense(expense: Expense) {
    if (!window.confirm(`¿Eliminar el costo "${expense.description}"?`)) return;
    setState((current) => ({
      ...current,
      expenses: current.expenses.filter((item) => item.id !== expense.id),
    }));
    notify("Costo eliminado.");
  }

  function handleReset() {
    if (!window.confirm("¿Restablecer todos los datos demo de facturación?")) return;
    reset();
    notify("Datos demo restablecidos.");
  }

  const tabCounts: Record<TabKey, number | null> = {
    resumen: null,
    facturas: state.invoices.length,
    cotizaciones: state.quotes.length,
    clientes: state.clients.length,
    catalogo: state.products.length,
    rentabilidad: projects.length,
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-primary">Finanzas</p>
          <h1 className="mt-2 flex items-center gap-3 text-4xl font-bold tracking-tight text-foreground lg:text-5xl">
            <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 text-primary accent-glow">
              <BillingIcon className="h-6 w-6" />
            </span>
            Facturación
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Clientes, cotizaciones, facturas, cobros y rentabilidad conectados a tus proyectos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setQuoteDialog({ open: true, initial: null })}
            className="flex items-center gap-2 rounded-md border border-accent/40 bg-accent/10 px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent transition-colors hover:bg-accent/20"
          >
            <QuoteIcon className="h-4 w-4" />
            Nueva cotización
          </button>
          <button
            type="button"
            onClick={() => setInvoiceDialog({ open: true, initial: null })}
            className="flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary-foreground transition-colors hover:bg-secondary"
          >
            <PlusIcon className="h-4 w-4" />
            Nueva factura
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--hairline)] bg-background-deep px-3 py-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-success" />
          MVP local · los cambios se guardan en este navegador
        </span>
        <button type="button" onClick={handleReset} className="text-primary hover:text-secondary">
          Restablecer datos demo
        </button>
      </div>

      <section aria-label="Indicadores de facturación" className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Facturado"
          value={formatMoney(kpis.invoiced)}
          hint={`${kpis.invoiceCount} facturas emitidas`}
          icon={<ReceiptIcon className="h-5 w-5" />}
          color="border-t-primary"
          text="text-primary"
        />
        <KpiCard
          label="Cobrado"
          value={formatMoney(kpis.collected)}
          hint="Pagos conciliados"
          icon={<PaymentIcon className="h-5 w-5" />}
          color="border-t-success"
          text="text-success"
        />
        <KpiCard
          label="Por cobrar"
          value={formatMoney(kpis.receivable)}
          hint="Saldo de facturas emitidas"
          icon={<WalletIcon className="h-5 w-5" />}
          color="border-t-accent"
          text="text-accent"
        />
        <KpiCard
          label="Vencido"
          value={formatMoney(kpis.overdue)}
          hint={`${kpis.overdueCount} facturas vencidas`}
          icon={<AlertIcon className="h-5 w-5" />}
          color="border-t-destructive"
          text="text-destructive"
        />
      </section>

      <div className="mt-8 flex gap-1 overflow-x-auto border-b border-border" role="tablist" aria-label="Secciones de facturación">
        {TABS.map((item) => {
          const Icon = item.icon;
          const isActive = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setTab(item.key)}
              className={cn(
                "flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 font-mono text-[10px] uppercase tracking-wider transition-colors",
                isActive
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
              {tabCounts[item.key] !== null ? (
                <span className="rounded-full border border-border px-1.5 py-0.5 text-[9px] text-muted-foreground">
                  {tabCounts[item.key]}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {tab === "resumen" ? (
          <div className="space-y-6">
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
              <MonthlyBillingChart data={monthly} />
              <InvoiceStatusDonut counts={distribution} />
            </div>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <section className="panel overflow-hidden" aria-label="Facturas recientes">
                <div className="flex items-center justify-between border-b border-border px-5 py-3">
                  <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-foreground">Facturas recientes</h3>
                  <button
                    type="button"
                    onClick={() => setTab("facturas")}
                    className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-primary hover:text-secondary"
                  >
                    Ver todas <ArrowRightIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-sm">
                    <thead>
                      <tr className="border-b border-border text-left">
                        <th className="px-5 py-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Factura</th>
                        <th className="px-5 py-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Cliente</th>
                        <th className="px-5 py-2 text-right font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Total</th>
                        <th className="px-5 py-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentInvoices.map((row) => (
                        <tr key={row.invoice.id} className="border-b border-border/70 last:border-0">
                          <td className="px-5 py-3">
                            <button
                              type="button"
                              onClick={() => setDetailInvoice(row.invoice)}
                              className="font-mono text-xs text-primary hover:text-secondary"
                            >
                              {row.invoice.number}
                            </button>
                            <span className="mt-0.5 block text-[10px] text-muted-foreground">{formatDate(row.invoice.issueDate)}</span>
                          </td>
                          <td className="px-5 py-3 text-xs text-foreground">{row.clientName}</td>
                          <td className="px-5 py-3 text-right font-mono text-xs text-foreground">{formatMoney(row.total)}</td>
                          <td className="px-5 py-3">
                            <StatusPill status={row.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="panel p-5" aria-label="Ranking de clientes">
                <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-foreground">Top clientes</h3>
                <p className="mt-1 text-xs text-muted-foreground">Facturación acumulada por cliente.</p>
                <ul className="mt-5 space-y-4">
                  {clientRanking.map((item, index) => (
                    <li key={item.clientId}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex min-w-0 items-center gap-2 text-foreground">
                          <span className="font-mono text-[9px] text-muted-foreground">0{index + 1}</span>
                          <span className="truncate">{item.name}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-primary">{formatMoney(item.total)}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, item.width)}%` }} />
                      </div>
                    </li>
                  ))}
                  {clientRanking.length === 0 ? (
                    <li className="text-xs text-muted-foreground">Todavía no hay facturación registrada.</li>
                  ) : null}
                </ul>
              </section>
            </div>
          </div>
        ) : null}

        {tab === "facturas" ? (
          <div className="space-y-4">
            <FilterBar
              search={search}
              onSearch={setSearch}
              placeholder="Buscar por número, cliente o proyecto…"
              projectFilter={projectFilter}
              projects={projects}
              onProjectChange={setProjectFilter}
            >
              <select
                aria-label="Filtrar facturas por estado"
                value={invoiceStatus}
                onChange={(event) => setInvoiceStatus(event.target.value as "all" | InvoiceComputedStatus)}
                className={selectClass}
              >
                <option value="all">Todos los estados</option>
                {Object.entries(INVOICE_STATUS_META).map(([value, meta]) => (
                  <option key={value} value={value}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </FilterBar>

            <section className="panel overflow-hidden" aria-label="Listado de facturas">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left">
                      <Th>Factura</Th>
                      <Th>Cliente</Th>
                      <Th>Proyecto</Th>
                      <Th>Emisión</Th>
                      <Th>Vencimiento</Th>
                      <Th align="right">Total</Th>
                      <Th align="right">Saldo</Th>
                      <Th>Estado</Th>
                      <Th align="right">Acciones</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInvoices.map((row) => (
                      <tr key={row.invoice.id} className="border-b border-border/70 last:border-0 hover:bg-primary/[0.04]">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setDetailInvoice(row.invoice)}
                            className="font-mono text-xs font-medium text-primary hover:text-secondary"
                          >
                            {row.invoice.number}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-xs text-foreground">{row.clientName}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {row.projectName ? (
                            <span className="flex items-center gap-1.5">
                              <FolderIcon className="h-3.5 w-3.5 text-accent" />
                              {row.projectName}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">{formatDate(row.invoice.issueDate)}</td>
                        <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">{formatDate(row.invoice.dueDate)}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-foreground">{formatMoney(row.total)}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-warning">{formatMoney(row.balance)}</td>
                        <td className="px-4 py-3"><StatusPill status={row.status} /></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <IconButton label={`Ver ${row.invoice.number}`} onClick={() => setDetailInvoice(row.invoice)}>
                              <EyeIcon className="h-3.5 w-3.5" />
                            </IconButton>
                            {row.invoice.status === "issued" && row.balance > 0 ? (
                              <IconButton label={`Registrar pago de ${row.invoice.number}`} onClick={() => setPaymentInvoice(row.invoice)}>
                                <PaymentIcon className="h-3.5 w-3.5" />
                              </IconButton>
                            ) : null}
                            {row.invoice.status === "draft" ? (
                              <IconButton
                                label={`Editar ${row.invoice.number}`}
                                onClick={() => setInvoiceDialog({ open: true, initial: row.invoice })}
                              >
                                <PencilIcon className="h-3.5 w-3.5" />
                              </IconButton>
                            ) : null}
                            {row.invoice.status === "draft" ? (
                              <IconButton label={`Eliminar ${row.invoice.number}`} onClick={() => deleteInvoice(row.invoice)} danger>
                                <TrashIcon className="h-3.5 w-3.5" />
                              </IconButton>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-background-deep">
                    <tr>
                      <td colSpan={5} className="px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {filteredInvoices.length} facturas
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-foreground">
                        {formatMoney(round2(filteredInvoices.reduce((acc, row) => acc + row.total, 0)))}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-warning">
                        {formatMoney(round2(filteredInvoices.reduce((acc, row) => acc + row.balance, 0)))}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
              {filteredInvoices.length === 0 ? <EmptyState message="No hay facturas que coincidan con los filtros." /> : null}
            </section>
          </div>
        ) : null}

        {tab === "cotizaciones" ? (
          <div className="space-y-4">
            <FilterBar
              search={search}
              onSearch={setSearch}
              placeholder="Buscar por número, cliente o proyecto…"
              projectFilter={projectFilter}
              projects={projects}
              onProjectChange={setProjectFilter}
            >
              <select
                aria-label="Filtrar cotizaciones por estado"
                value={quoteStatus}
                onChange={(event) => setQuoteStatus(event.target.value as "all" | QuoteStatus)}
                className={selectClass}
              >
                <option value="all">Todos los estados</option>
                {Object.entries(QUOTE_STATUS_META).map(([value, meta]) => (
                  <option key={value} value={value}>
                    {meta.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setQuoteDialog({ open: true, initial: null })}
                className="flex items-center gap-2 rounded-md bg-accent px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-white hover:bg-accent/80"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Nueva
              </button>
            </FilterBar>

            <section className="panel overflow-hidden" aria-label="Listado de cotizaciones">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left">
                      <Th>Cotización</Th>
                      <Th>Cliente</Th>
                      <Th>Proyecto</Th>
                      <Th>Emisión</Th>
                      <Th>Válida hasta</Th>
                      <Th align="right">Total</Th>
                      <Th>Estado</Th>
                      <Th align="right">Acciones</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredQuotes.map((row) => {
                      const meta = QUOTE_STATUS_META[row.quote.status];
                      return (
                        <tr key={row.quote.id} className="border-b border-border/70 last:border-0 hover:bg-primary/[0.04]">
                          <td className="px-4 py-3 font-mono text-xs font-medium text-accent">{row.quote.number}</td>
                          <td className="px-4 py-3 text-xs text-foreground">{row.clientName}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {row.projectName ? (
                              <span className="flex items-center gap-1.5">
                                <FolderIcon className="h-3.5 w-3.5 text-accent" />
                                {row.projectName}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">{formatDate(row.quote.issueDate)}</td>
                          <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">{formatDate(row.quote.validUntil)}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-foreground">{formatMoney(row.total)}</td>
                          <td className="px-4 py-3">
                            <span className={cn("rounded-full border px-2.5 py-1 font-mono text-[10px]", meta.pill)}>{meta.label}</span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              {quoteIsConvertible(row.quote) ? (
                                <button
                                  type="button"
                                  onClick={() => convertQuote(row.quote)}
                                  className="flex items-center gap-1 rounded-md border border-success/40 bg-success/10 px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-success hover:bg-success/20"
                                >
                                  <ReceiptIcon className="h-3 w-3" />
                                  Convertir
                                </button>
                              ) : null}
                              {row.quote.status !== "converted" ? (
                                <IconButton
                                  label={`Editar ${row.quote.number}`}
                                  onClick={() => setQuoteDialog({ open: true, initial: row.quote })}
                                >
                                  <PencilIcon className="h-3.5 w-3.5" />
                                </IconButton>
                              ) : null}
                              {row.quote.status !== "converted" ? (
                                <IconButton label={`Eliminar ${row.quote.number}`} onClick={() => deleteQuote(row.quote)} danger>
                                  <TrashIcon className="h-3.5 w-3.5" />
                                </IconButton>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-background-deep">
                    <tr>
                      <td colSpan={5} className="px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {filteredQuotes.length} cotizaciones
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-foreground">
                        {formatMoney(round2(filteredQuotes.reduce((acc, row) => acc + row.total, 0)))}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
              {filteredQuotes.length === 0 ? <EmptyState message="No hay cotizaciones que coincidan con los filtros." /> : null}
            </section>
          </div>
        ) : null}

        {tab === "clientes" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="relative min-w-[240px] flex-1">
                <span className="sr-only">Buscar clientes</span>
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar cliente, RIF o contacto…"
                  className="h-10 w-full rounded-md border border-border bg-background-deep pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
                />
              </label>
              <button
                type="button"
                onClick={() => setClientDialog({ open: true, initial: null })}
                className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Nuevo cliente
              </button>
            </div>

            <section aria-label="Cartera de clientes" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {state.clients
                .filter((client) => {
                  const term = search.trim().toLowerCase();
                  if (!term) return true;
                  return (
                    client.name.toLowerCase().includes(term) ||
                    client.taxId.toLowerCase().includes(term) ||
                    client.contact.toLowerCase().includes(term)
                  );
                })
                .map((client) => {
                  const summary = invoiceRows.filter((row) => row.invoice.clientId === client.id);
                  const invoiced = round2(summary.reduce((acc, row) => acc + row.total, 0));
                  const pending = round2(summary.reduce((acc, row) => acc + row.balance, 0));
                  return (
                    <article key={client.id} className="panel p-5">
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 text-accent">
                          <ClientIcon className="h-5 w-5" />
                        </span>
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-1 font-mono text-[10px]",
                            client.status === "active"
                              ? "border-success/40 bg-success/15 text-success"
                              : "border-border bg-muted text-muted-foreground"
                          )}
                        >
                          {CLIENT_STATUS_LABEL[client.status]}
                        </span>
                      </div>
                      <h3 className="mt-4 text-base font-semibold text-foreground">{client.name}</h3>
                      <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{client.taxId || "Sin RIF"}</p>
                      <dl className="mt-4 space-y-1.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-foreground">Contacto</dt>
                          <dd className="truncate text-foreground">{client.contact || "—"}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-foreground">Email</dt>
                          <dd className="truncate text-foreground">{client.email || "—"}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-foreground">Facturado</dt>
                          <dd className="font-mono text-primary">{formatMoney(invoiced)}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-foreground">Por cobrar</dt>
                          <dd className="font-mono text-warning">{formatMoney(pending)}</dd>
                        </div>
                      </dl>
                      <div className="mt-4 flex items-center justify-end gap-2 border-t border-border pt-3">
                        <button
                          type="button"
                          onClick={() => setClientDialog({ open: true, initial: client })}
                          className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-primary"
                        >
                          <PencilIcon className="h-3.5 w-3.5" /> Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteClient(client)}
                          className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-destructive"
                        >
                          <TrashIcon className="h-3.5 w-3.5" /> Eliminar
                        </button>
                      </div>
                    </article>
                  );
                })}
            </section>
          </div>
        ) : null}

        {tab === "catalogo" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
                Los productos alimentan las líneas de cotizaciones y facturas. El precio se copia como snapshot al documento.
              </p>
              <button
                type="button"
                onClick={() => setProductDialog({ open: true, initial: null })}
                className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Nuevo producto
              </button>
            </div>

            <section aria-label="Catálogo de productos" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {state.products.map((product) => (
                <article key={product.id} className="panel flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                      <ProductIcon className="h-5 w-5" />
                    </span>
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-1 font-mono text-[10px]",
                        product.active
                          ? "border-success/40 bg-success/15 text-success"
                          : "border-border bg-muted text-muted-foreground"
                      )}
                    >
                      {product.active ? "Activo" : "Inactivo"}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-foreground">{product.name}</h3>
                  <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-xs text-muted-foreground">
                    {product.description || "Sin descripción."}
                  </p>
                  <div className="mt-4 flex items-end justify-between border-t border-border pt-4">
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Precio</p>
                      <p className="mt-1 font-mono text-lg font-semibold text-primary">{formatMoney(product.unitPrice)}</p>
                      <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">por {product.unit}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">IVA</p>
                      <p className="mt-1 font-mono text-sm text-foreground">{product.taxRate}%</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-border pt-3">
                    <button
                      type="button"
                      onClick={() => setProductDialog({ open: true, initial: product })}
                      className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-primary"
                    >
                      <PencilIcon className="h-3.5 w-3.5" /> Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProduct(product)}
                      className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-destructive"
                    >
                      <TrashIcon className="h-3.5 w-3.5" /> Eliminar
                    </button>
                  </div>
                </article>
              ))}
            </section>
          </div>
        ) : null}

        {tab === "rentabilidad" ? (
          <ProfitabilityView
            projects={projects}
            state={state}
            onAddCost={(projectId) =>
              setExpenseDialog({
                open: true,
                initial: null,
                defaultProjectId: projectId,
              })
            }
            onEditCost={(expense) => setExpenseDialog({ open: true, initial: expense })}
            onDeleteCost={deleteExpense}
          />
        ) : null}
      </div>

      {toast ? (
        <div
          role="status"
          className={cn(
            "fixed bottom-5 right-5 z-[60] max-w-sm rounded-md border px-4 py-3 text-sm shadow-xl",
            toast.type === "success"
              ? "border-success/40 bg-[hsl(var(--background-deep))] text-success"
              : "border-destructive/40 bg-[hsl(var(--background-deep))] text-destructive"
          )}
        >
          {toast.message}
        </div>
      ) : null}

      <DocumentDialog
        kind="invoice"
        open={invoiceDialog.open}
        onClose={() => setInvoiceDialog({ open: false, initial: null })}
        initial={invoiceDialog.initial}
        clients={state.clients}
        products={state.products}
        projects={projects}
        onSave={saveInvoice}
      />
      <DocumentDialog
        kind="quote"
        open={quoteDialog.open}
        onClose={() => setQuoteDialog({ open: false, initial: null })}
        initial={quoteDialog.initial}
        clients={state.clients}
        products={state.products}
        projects={projects}
        onSave={saveQuote}
      />
      <ClientDialog
        open={clientDialog.open}
        onClose={() => setClientDialog({ open: false, initial: null })}
        initial={clientDialog.initial}
        onSave={saveClient}
      />
      <ProductDialog
        open={productDialog.open}
        onClose={() => setProductDialog({ open: false, initial: null })}
        initial={productDialog.initial}
        onSave={saveProduct}
      />
      <ExpenseDialog
        open={expenseDialog.open}
        onClose={() => setExpenseDialog({ open: false, initial: null })}
        initial={expenseDialog.initial}
        projects={projects}
        defaultProjectId={expenseDialog.defaultProjectId}
        onSave={async (values) => saveExpense(values)}
      />
      <InvoiceDetailDialog
        invoice={detailInvoice}
        client={detailInvoice ? clientsById.get(detailInvoice.clientId) : undefined}
        projectName={
          detailInvoice?.projectId ? projectsById.get(detailInvoice.projectId)?.name ?? "Proyecto no encontrado" : null
        }
        projectDescription={
          detailInvoice?.projectId ? projectsById.get(detailInvoice.projectId)?.description ?? null : null
        }
        payments={detailInvoice ? paymentsForInvoice(state.payments, detailInvoice.id) : []}
        onClose={() => setDetailInvoice(null)}
        onAddPayment={() => {
          if (detailInvoice) setPaymentInvoice(detailInvoice);
        }}
        onEdit={() => {
          if (detailInvoice) {
            setInvoiceDialog({ open: true, initial: detailInvoice });
            setDetailInvoice(null);
          }
        }}
        onIssue={() => {
          if (detailInvoice) issueInvoice(detailInvoice);
        }}
        onVoid={() => {
          if (detailInvoice) voidInvoice(detailInvoice);
        }}
      />
      <PaymentDialog
        open={Boolean(paymentInvoice)}
        onClose={() => setPaymentInvoice(null)}
        invoice={paymentInvoice}
        payments={state.payments}
        onSave={savePayment}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Subcomponentes                                                      */
/* ------------------------------------------------------------------ */

function KpiCard({
  label,
  value,
  hint,
  icon,
  color,
  text,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ReactNode;
  color: string;
  text: string;
}) {
  return (
    <div className={cn("panel border-t-4 p-5", color)}>
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
        <span className={text}>{icon}</span>
      </div>
      <p className={cn("mt-3 font-mono text-2xl font-semibold xl:text-3xl", text)}>{value}</p>
      <p className="mt-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">{hint}</p>
    </div>
  );
}

function StatusPill({ status }: { status: InvoiceComputedStatus }) {
  const meta = INVOICE_STATUS_META[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px]", meta.pill)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}

function IconButton({
  label,
  onClick,
  children,
  danger,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded border border-border text-muted-foreground transition-colors",
        danger ? "hover:border-destructive hover:text-destructive" : "hover:border-primary hover:text-primary"
      )}
    >
      {children}
    </button>
  );
}

function Th({ children, align = "left" }: { children: React.ReactNode; align?: "left" | "right" }) {
  return (
    <th
      className={cn(
        "px-4 py-2.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground",
        align === "right" ? "text-right" : "text-left"
      )}
    >
      {children}
    </th>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center px-5 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--hairline)] bg-card text-primary">
        <BillingIcon className="h-6 w-6" />
      </span>
      <p className="mt-3 text-sm text-foreground">{message}</p>
      <p className="mt-1 text-xs text-muted-foreground">Ajusta los filtros o crea un documento nuevo.</p>
    </div>
  );
}

function FilterBar({
  search,
  onSearch,
  placeholder,
  projectFilter,
  projects,
  onProjectChange,
  children,
}: {
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  projectFilter: string;
  projects: Project[];
  onProjectChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="panel flex flex-wrap items-center gap-3 p-4">
      <label className="relative min-w-[220px] flex-1">
        <span className="sr-only">Buscar</span>
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder={placeholder}
          className="h-10 w-full rounded-md border border-border bg-background-deep pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
        />
      </label>
      <select
        aria-label="Filtrar por proyecto"
        value={projectFilter}
        onChange={(event) => onProjectChange(event.target.value)}
        className={selectClass}
      >
        <option value="all">Todos los proyectos</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
      {children}
      {projectFilter !== "all" ? (
        <button
          type="button"
          onClick={() => onProjectChange("all")}
          className="font-mono text-[10px] uppercase tracking-wider text-primary hover:text-secondary"
        >
          Limpiar proyecto
        </button>
      ) : null}
    </div>
  );
}

function ProfitabilityView({
  projects,
  state,
  onAddCost,
  onEditCost,
  onDeleteCost,
}: {
  projects: Project[];
  state: BillingState;
  onAddCost: (projectId?: string) => void;
  onEditCost: (expense: Expense) => void;
  onDeleteCost: (expense: Expense) => void;
}) {
  const rows = projects
    .map((project) => ({
      project,
      summary: projectBillingSummary(state, project.id),
    }))
    .sort((a, b) => b.summary.invoiced - a.summary.invoiced);

  const totals = rows.reduce(
    (acc, row) => ({
      budget: acc.budget + row.summary.budget,
      invoiced: acc.invoiced + row.summary.invoiced,
      collected: acc.collected + row.summary.collected,
      costs: acc.costs + row.summary.costs,
      margin: acc.margin + row.summary.margin,
    }),
    { budget: 0, invoiced: 0, collected: 0, costs: 0, margin: 0 }
  );

  const expenses = [...state.expenses].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-foreground">Rentabilidad por proyecto</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Presupuesto desde cotizaciones aceptadas; costos imputados al proyecto. Los proyectos son la única fuente de verdad.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onAddCost()}
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          Registrar costo
        </button>
      </div>

      <section className="panel overflow-hidden" aria-label="Tabla de rentabilidad">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <Th>Proyecto</Th>
                <Th align="right">Presupuesto</Th>
                <Th align="right">Facturado</Th>
                <Th align="right">Cobrado</Th>
                <Th align="right">Costos</Th>
                <Th align="right">Margen</Th>
                <Th>Avance</Th>
                <Th align="right">Costo</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ project, summary }) => (
                <tr key={project.id} className="border-b border-border/70 last:border-0">
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2 text-xs font-medium text-foreground">
                      <FolderIcon className="h-4 w-4 text-primary" />
                      {project.name}
                    </span>
                    <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                      {summary.invoiceCount} facturas · {summary.paidCount} pagadas
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground">{formatMoney(summary.budget)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-foreground">{formatMoney(summary.invoiced)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-success">{formatMoney(summary.collected)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-destructive">{formatMoney(summary.costs)}</td>
                  <td
                    className={cn(
                      "px-4 py-3 text-right font-mono text-xs font-semibold",
                      summary.margin >= 0 ? "text-success" : "text-destructive"
                    )}
                  >
                    {formatMoney(summary.margin)}
                    <span className="mt-0.5 block text-[9px] font-normal text-muted-foreground">
                      {summary.marginPct.toFixed(1)}%
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full", summary.margin >= 0 ? "bg-success" : "bg-destructive")}
                        style={{ width: `${Math.min(100, Math.max(3, Math.abs(summary.marginPct)))}%` }}
                      />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onAddCost(project.id)}
                      aria-label={`Registrar costo para ${project.name}`}
                      className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground hover:border-primary hover:text-primary"
                    >
                      <PlusIcon className="h-3 w-3" /> Costo
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-background-deep">
              <tr>
                <td className="px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Totales</td>
                <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground">{formatMoney(totals.budget)}</td>
                <td className="px-4 py-3 text-right font-mono text-xs text-foreground">{formatMoney(totals.invoiced)}</td>
                <td className="px-4 py-3 text-right font-mono text-xs text-success">{formatMoney(totals.collected)}</td>
                <td className="px-4 py-3 text-right font-mono text-xs text-destructive">{formatMoney(totals.costs)}</td>
                <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-success">{formatMoney(totals.margin)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className="panel overflow-hidden" aria-label="Costos registrados">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-foreground">Costos registrados</h3>
          <span className="font-mono text-[10px] text-muted-foreground">{expenses.length} movimientos</span>
        </div>
        {expenses.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-muted-foreground">Todavía no hay costos imputados.</p>
        ) : (
          <ul className="divide-y divide-border">
            {expenses.map((expense) => {
              const project = projects.find((item) => item.id === expense.projectId);
              return (
                <li key={expense.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-md border border-destructive/30 bg-destructive/10 text-destructive">
                      <WalletIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">{expense.description}</p>
                      <p className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                        {project?.name ?? "Proyecto no encontrado"} · {expense.category} · {formatDate(expense.date)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-semibold text-destructive">{formatMoney(expense.amount)}</span>
                    <button
                      type="button"
                      aria-label={`Editar costo ${expense.description}`}
                      onClick={() => onEditCost(expense)}
                      className="text-muted-foreground hover:text-primary"
                    >
                      <PencilIcon className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Eliminar costo ${expense.description}`}
                      onClick={() => onDeleteCost(expense)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
