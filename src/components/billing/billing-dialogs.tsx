"use client";

import * as React from "react";
import {
  AlertIcon,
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
  TrashIcon,
  WalletIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import type {
  Client,
  DocumentLine,
  Expense,
  Invoice,
  InvoiceBaseStatus,
  Payment,
  PaymentMethod,
  Product,
  Quote,
  QuoteStatus,
} from "@/lib/billing/types";
import type { Project } from "@/lib/types";
import {
  addDaysISO,
  documentTotals,
  formatDate,
  formatMoney,
  invoiceBalance,
  invoiceDisplayStatus,
  invoicePaidAmount,
  todayISO,
} from "@/lib/billing/store";
import {
  INVOICE_STATUS_META,
  PAYMENT_METHOD_LABEL,
  QUOTE_STATUS_META,
} from "@/components/billing/billing-meta";

export type SaveResult = { ok: true } | { ok: false; error: string };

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

function newLineId() {
  return `line_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function emptyLine(): DocumentLine {
  return {
    id: newLineId(),
    productId: null,
    description: "",
    quantity: 1,
    unitPrice: 0,
    taxRate: 16,
  };
}

const PROJECT_STATUS_LABEL: Record<string, string> = {
  draft: "Borrador",
  pending: "Pendiente",
  active: "En curso",
  paused: "Pausado",
  completed: "Completado",
  cancelled: "Cancelado",
  archived: "Archivado",
};

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  icon?: React.ReactNode;
  width?: string;
  children: React.ReactNode;
}

export function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  icon,
  width = "max-w-2xl",
  children,
}: ModalShellProps) {
  const titleId = React.useId();

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 p-4 py-8 backdrop-blur-sm sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "hairline-grid accent-glow w-full overflow-hidden rounded-xl border border-primary/40 bg-card shadow-2xl",
          width
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] bg-primary px-6 py-4">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-primary-foreground/70">{subtitle}</p>
            <h2 id={titleId} className="mt-1 flex items-center gap-2 text-lg font-bold text-primary-foreground">
              {icon}
              {title}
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
        {children}
      </div>
    </div>
  );
}

function DialogActions({
  pending,
  onClose,
  submitLabel,
}: {
  pending: boolean;
  onClose: () => void;
  submitLabel: string;
}) {
  return (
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
        {pending ? "Guardando…" : submitLabel}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cliente                                                             */
/* ------------------------------------------------------------------ */

export type ClientInput = Omit<Client, "id" | "createdAt">;

const EMPTY_CLIENT: ClientInput = {
  name: "",
  taxId: "",
  contact: "",
  email: "",
  phone: "",
  address: "",
  status: "active",
  notes: "",
};

export function ClientDialog({
  open,
  onClose,
  initial,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  initial: Client | null;
  onSave: (values: ClientInput) => Promise<SaveResult>;
}) {
  const [form, setForm] = React.useState<ClientInput>(EMPTY_CLIENT);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setForm(
      initial
        ? {
            name: initial.name,
            taxId: initial.taxId,
            contact: initial.contact,
            email: initial.email,
            phone: initial.phone,
            address: initial.address,
            status: initial.status,
            notes: initial.notes,
          }
        : EMPTY_CLIENT
    );
    setError(null);
  }, [open, initial]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("El nombre del cliente es obligatorio.");
      return;
    }
    setPending(true);
    const result = await onSave({ ...form, name: form.name.trim() });
    setPending(false);
    if (result.ok) onClose();
    else setError(result.error);
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={initial ? "Editar cliente" : "Nuevo cliente"}
      subtitle="Cartera comercial"
      icon={<ClientIcon className="h-5 w-5" />}
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <ClientIcon className="h-3.5 w-3.5 text-primary" /> Nombre
            </span>
            <input
              autoFocus
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className={inputClass}
              placeholder="Razón social"
            />
          </label>
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <CheckIcon className="h-3.5 w-3.5 text-accent" /> RIF / Tax ID
            </span>
            <input
              value={form.taxId}
              onChange={(event) => setForm({ ...form, taxId: event.target.value })}
              className={inputClass}
              placeholder="J-00000000-0"
            />
          </label>
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <ClientIcon className="h-3.5 w-3.5 text-accent" /> Contacto
            </span>
            <input
              value={form.contact}
              onChange={(event) => setForm({ ...form, contact: event.target.value })}
              className={inputClass}
              placeholder="Nombre del contacto"
            />
          </label>
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <CalendarIcon className="h-3.5 w-3.5 text-warning" /> Estado
            </span>
            <select
              value={form.status}
              onChange={(event) => setForm({ ...form, status: event.target.value as Client["status"] })}
              className={inputClass}
            >
              <option value="active">Activo</option>
              <option value="inactive">Inactivo</option>
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <BillingIcon className="h-3.5 w-3.5 text-primary" /> Email
            </span>
            <input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              className={inputClass}
              placeholder="cliente@empresa.com"
            />
          </label>
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <PaymentIcon className="h-3.5 w-3.5 text-success" /> Teléfono
            </span>
            <input
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              className={inputClass}
              placeholder="+58 000-000-0000"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className={labelClass}>
            <ReceiptIcon className="h-3.5 w-3.5 text-muted-foreground" /> Dirección
          </span>
          <input
            value={form.address}
            onChange={(event) => setForm({ ...form, address: event.target.value })}
            className={inputClass}
            placeholder="Dirección fiscal"
          />
        </label>

        <label className="block space-y-1.5">
          <span className={labelClass}>
            <QuoteIcon className="h-3.5 w-3.5 text-muted-foreground" /> Notas
          </span>
          <textarea
            rows={3}
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
            className={areaClass}
            placeholder="Condiciones, contacto o contexto del cliente"
          />
        </label>

        {fieldError(error)}
        <DialogActions pending={pending} onClose={onClose} submitLabel={initial ? "Guardar cambios" : "Guardar cliente"} />
      </form>
    </ModalShell>
  );
}

/* ------------------------------------------------------------------ */
/* Producto                                                            */
/* ------------------------------------------------------------------ */

export type ProductInput = Omit<Product, "id">;

const EMPTY_PRODUCT: ProductInput = {
  name: "",
  description: "",
  unit: "servicio",
  unitPrice: 0,
  taxRate: 16,
  active: true,
};

export function ProductDialog({
  open,
  onClose,
  initial,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  initial: Product | null;
  onSave: (values: ProductInput) => Promise<SaveResult>;
}) {
  const [form, setForm] = React.useState<ProductInput>(EMPTY_PRODUCT);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setForm(
      initial
        ? {
            name: initial.name,
            description: initial.description,
            unit: initial.unit,
            unitPrice: initial.unitPrice,
            taxRate: initial.taxRate,
            active: initial.active,
          }
        : EMPTY_PRODUCT
    );
    setError(null);
  }, [open, initial]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("El nombre del producto es obligatorio.");
      return;
    }
    if (form.unitPrice < 0) {
      setError("El precio no puede ser negativo.");
      return;
    }
    setPending(true);
    const result = await onSave({ ...form, name: form.name.trim() });
    setPending(false);
    if (result.ok) onClose();
    else setError(result.error);
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={initial ? "Editar producto" : "Nuevo producto"}
      subtitle="Catálogo de servicios"
      icon={<ProductIcon className="h-5 w-5" />}
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        <label className="block space-y-1.5">
          <span className={labelClass}>
            <ProductIcon className="h-3.5 w-3.5 text-primary" /> Nombre
          </span>
          <input
            autoFocus
            required
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            className={inputClass}
            placeholder="Nombre del producto o servicio"
          />
        </label>

        <label className="block space-y-1.5">
          <span className={labelClass}>
            <QuoteIcon className="h-3.5 w-3.5 text-accent" /> Descripción
          </span>
          <textarea
            rows={2}
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            className={areaClass}
            placeholder="Detalle que aparece en la cotización"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <CheckIcon className="h-3.5 w-3.5 text-success" /> Unidad
            </span>
            <input
              value={form.unit}
              onChange={(event) => setForm({ ...form, unit: event.target.value })}
              className={inputClass}
              placeholder="hora, mes, servicio"
            />
          </label>
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <BillingIcon className="h-3.5 w-3.5 text-primary" /> Precio
            </span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.unitPrice}
              onChange={(event) => setForm({ ...form, unitPrice: Number(event.target.value) })}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <ReceiptIcon className="h-3.5 w-3.5 text-warning" /> IVA %
            </span>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={form.taxRate}
              onChange={(event) => setForm({ ...form, taxRate: Number(event.target.value) })}
              className={inputClass}
            />
          </label>
        </div>

        <label className="flex items-center gap-3 rounded-md border border-border bg-background-deep px-3 py-2.5">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(event) => setForm({ ...form, active: event.target.checked })}
            className="h-4 w-4 accent-[hsl(var(--primary))]"
          />
          <span className="text-sm text-foreground">Disponible para nuevas cotizaciones</span>
        </label>

        {fieldError(error)}
        <DialogActions pending={pending} onClose={onClose} submitLabel={initial ? "Guardar cambios" : "Guardar producto"} />
      </form>
    </ModalShell>
  );
}

/* ------------------------------------------------------------------ */
/* Gasto de proyecto                                                   */
/* ------------------------------------------------------------------ */

export type ExpenseInput = Omit<Expense, "id">;

export function ExpenseDialog({
  open,
  onClose,
  initial,
  projects,
  defaultProjectId,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  initial: Expense | null;
  projects: Project[];
  defaultProjectId?: string;
  onSave: (values: ExpenseInput) => Promise<SaveResult>;
}) {
  const [form, setForm] = React.useState<ExpenseInput>({
    projectId: "",
    category: "Operación",
    description: "",
    amount: 0,
    date: todayISO(),
  });
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setForm(
      initial
        ? {
            projectId: initial.projectId,
            category: initial.category,
            description: initial.description,
            amount: initial.amount,
            date: initial.date,
          }
        : {
            projectId: defaultProjectId ?? projects[0]?.id ?? "",
            category: "Operación",
            description: "",
            amount: 0,
            date: todayISO(),
          }
    );
    setError(null);
  }, [open, initial, defaultProjectId, projects]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.projectId) {
      setError("Selecciona el proyecto al que se imputa el costo.");
      return;
    }
    if (!form.description.trim()) {
      setError("Describe el costo.");
      return;
    }
    if (form.amount <= 0) {
      setError("El monto debe ser mayor que cero.");
      return;
    }
    setPending(true);
    const result = await onSave({ ...form, description: form.description.trim() });
    setPending(false);
    if (result.ok) onClose();
    else setError(result.error);
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={initial ? "Editar costo" : "Registrar costo"}
      subtitle="Rentabilidad por proyecto"
      icon={<WalletIcon className="h-5 w-5" />}
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        <label className="block space-y-1.5">
          <span className={labelClass}>
            <FolderIcon className="h-3.5 w-3.5 text-primary" /> Proyecto
          </span>
          <select
            value={form.projectId}
            onChange={(event) => setForm({ ...form, projectId: event.target.value })}
            className={inputClass}
            required
          >
            <option value="">Selecciona un proyecto</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <WalletIcon className="h-3.5 w-3.5 text-accent" /> Categoría
            </span>
            <input
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value })}
              className={inputClass}
              placeholder="Infraestructura, subcontrato…"
            />
          </label>
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <CalendarIcon className="h-3.5 w-3.5 text-warning" /> Fecha
            </span>
            <input
              type="date"
              value={form.date}
              onChange={(event) => setForm({ ...form, date: event.target.value })}
              className={inputClass}
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className={labelClass}>
            <QuoteIcon className="h-3.5 w-3.5 text-muted-foreground" /> Descripción
          </span>
          <input
            autoFocus
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            className={inputClass}
            placeholder="¿En qué se gastó?"
          />
        </label>

        <label className="block space-y-1.5">
          <span className={labelClass}>
            <BillingIcon className="h-3.5 w-3.5 text-primary" /> Monto
          </span>
          <input
            type="number"
            min={0}
            step="0.01"
            value={form.amount}
            onChange={(event) => setForm({ ...form, amount: Number(event.target.value) })}
            className={inputClass}
          />
        </label>

        {fieldError(error)}
        <DialogActions pending={pending} onClose={onClose} submitLabel={initial ? "Guardar cambios" : "Guardar costo"} />
      </form>
    </ModalShell>
  );
}

/* ------------------------------------------------------------------ */
/* Pago                                                                */
/* ------------------------------------------------------------------ */

export interface PaymentInput {
  invoiceId: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  reference: string;
  notes: string;
}

export function PaymentDialog({
  open,
  onClose,
  invoice,
  payments,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  invoice: Invoice | null;
  payments: Payment[];
  onSave: (values: PaymentInput) => Promise<SaveResult>;
}) {
  const balance = invoice ? invoiceBalance(invoice, payments) : 0;
  const [form, setForm] = React.useState<PaymentInput>({
    invoiceId: "",
    date: todayISO(),
    amount: 0,
    method: "transfer",
    reference: "",
    notes: "",
  });
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open || !invoice) return;
    setForm({
      invoiceId: invoice.id,
      date: todayISO(),
      amount: Math.max(0, balance),
      method: "transfer",
      reference: "",
      notes: "",
    });
    setError(null);
  }, [open, invoice, balance]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invoice) return;
    if (form.amount <= 0) {
      setError("El monto del pago debe ser mayor que cero.");
      return;
    }
    if (form.amount > balance + 0.005) {
      setError(`El pago supera el saldo pendiente de ${formatMoney(balance)}.`);
      return;
    }
    setPending(true);
    const result = await onSave(form);
    setPending(false);
    if (result.ok) onClose();
    else setError(result.error);
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Registrar pago"
      subtitle={invoice ? invoice.number : "Cobros"}
      icon={<PaymentIcon className="h-5 w-5" />}
    >
      {invoice ? (
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid gap-3 rounded-lg border border-[var(--hairline)] bg-background-deep p-4 sm:grid-cols-3">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Total factura</p>
              <p className="mt-1 font-mono text-lg font-semibold text-foreground">
                {formatMoney(documentTotals(invoice.lines).total)}
              </p>
            </div>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Pagado</p>
              <p className="mt-1 font-mono text-lg font-semibold text-success">
                {formatMoney(invoicePaidAmount(payments, invoice.id))}
              </p>
            </div>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Saldo</p>
              <p className="mt-1 font-mono text-lg font-semibold text-warning">{formatMoney(balance)}</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className={labelClass}>
                <CalendarIcon className="h-3.5 w-3.5 text-warning" /> Fecha del pago
              </span>
              <input
                type="date"
                value={form.date}
                onChange={(event) => setForm({ ...form, date: event.target.value })}
                className={inputClass}
              />
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>
                <WalletIcon className="h-3.5 w-3.5 text-accent" /> Método
              </span>
              <select
                value={form.method}
                onChange={(event) => setForm({ ...form, method: event.target.value as PaymentMethod })}
                className={inputClass}
              >
                {Object.entries(PAYMENT_METHOD_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className={labelClass}>
                <BillingIcon className="h-3.5 w-3.5 text-primary" /> Monto
              </span>
              <input
                autoFocus
                type="number"
                min={0.01}
                step="0.01"
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: Number(event.target.value) })}
                className={inputClass}
              />
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>
                <ReceiptIcon className="h-3.5 w-3.5 text-accent" /> Referencia
              </span>
              <input
                value={form.reference}
                onChange={(event) => setForm({ ...form, reference: event.target.value })}
                className={inputClass}
                placeholder="TRF-00000"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className={labelClass}>
              <QuoteIcon className="h-3.5 w-3.5 text-muted-foreground" /> Notas
            </span>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
              className={areaClass}
              placeholder="Detalle o conciliación"
            />
          </label>

          {fieldError(error)}
          <DialogActions pending={pending} onClose={onClose} submitLabel="Registrar pago" />
        </form>
      ) : null}
    </ModalShell>
  );
}

/* ------------------------------------------------------------------ */
/* Documento: factura / cotización                                     */
/* ------------------------------------------------------------------ */

export interface DocumentInput {
  id?: string;
  clientId: string;
  projectId: string | null;
  issueDate: string;
  secondaryDate: string;
  status: string;
  notes: string;
  lines: DocumentLine[];
}

export function DocumentDialog({
  kind,
  open,
  onClose,
  initial,
  clients,
  products,
  projects,
  onSave,
}: {
  kind: "invoice" | "quote";
  open: boolean;
  onClose: () => void;
  initial: Invoice | Quote | null;
  clients: Client[];
  products: Product[];
  projects: Project[];
  onSave: (values: DocumentInput) => Promise<SaveResult>;
}) {
  const isInvoice = kind === "invoice";
  const [clientId, setClientId] = React.useState("");
  const [projectId, setProjectId] = React.useState("");
  const [issueDate, setIssueDate] = React.useState(todayISO());
  const [secondaryDate, setSecondaryDate] = React.useState(addDaysISO(30));
  const [status, setStatus] = React.useState("draft");
  const [notes, setNotes] = React.useState("");
  const [lines, setLines] = React.useState<DocumentLine[]>([emptyLine()]);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    if (initial) {
      setClientId(initial.clientId);
      setProjectId(initial.projectId ?? "");
      setIssueDate(initial.issueDate);
      setNotes(initial.notes);
      setStatus(initial.status);
      setSecondaryDate(isInvoice ? (initial as Invoice).dueDate : (initial as Quote).validUntil);
      setLines(initial.lines.map((line) => ({ ...line })));
    } else {
      setClientId(clients[0]?.id ?? "");
      setProjectId("");
      setIssueDate(todayISO());
      setSecondaryDate(addDaysISO(30));
      setStatus("draft");
      setNotes("");
      setLines([emptyLine()]);
    }
    setError(null);
  }, [open, initial, isInvoice, clients]);

  const totals = documentTotals(lines);
  const selectedProject = projects.find((project) => project.id === projectId) ?? null;

  function updateLine(id: string, patch: Partial<DocumentLine>) {
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  }

  function addProductLine(productId: string) {
    const product = products.find((item) => item.id === productId);
    if (!product) return;
    const nextLine = {
      id: newLineId(),
      productId,
      description: product.name,
      quantity: 1,
      unitPrice: product.unitPrice,
      taxRate: product.taxRate,
    };
    setLines((current) => {
      const empty = current.find(
        (line) => !line.productId && !line.description.trim() && line.quantity === 1 && line.unitPrice === 0
      );
      if (empty) return current.map((line) => (line.id === empty.id ? nextLine : line));
      return [...current, nextLine];
    });
  }

  function applyProduct(lineId: string, productId: string) {
    if (!productId) {
      updateLine(lineId, { productId: null });
      return;
    }
    const product = products.find((item) => item.id === productId);
    if (!product) return;
    updateLine(lineId, {
      productId,
      description: product.name,
      unitPrice: product.unitPrice,
      taxRate: product.taxRate,
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clientId) {
      setError("Selecciona un cliente.");
      return;
    }
    if (lines.length === 0) {
      setError("Agrega al menos una línea.");
      return;
    }
    if (lines.some((line) => !line.description.trim())) {
      setError("Todas las líneas necesitan una descripción.");
      return;
    }
    if (lines.some((line) => line.quantity <= 0)) {
      setError("La cantidad debe ser mayor que cero.");
      return;
    }
    if (lines.some((line) => line.unitPrice < 0)) {
      setError("El precio no puede ser negativo.");
      return;
    }

    setPending(true);
    const result = await onSave({
      id: initial?.id,
      clientId,
      projectId: projectId || null,
      issueDate,
      secondaryDate,
      status,
      notes: notes.trim(),
      lines,
    });
    setPending(false);
    if (result.ok) onClose();
    else setError(result.error);
  }

const title = initial ? `Editar ${initial.number}` : isInvoice ? "Nueva factura" : "Nueva cotización";

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={title}
      subtitle={isInvoice ? "Cuentas por cobrar" : "Propuesta comercial"}
      icon={isInvoice ? <ReceiptIcon className="h-5 w-5" /> : <QuoteIcon className="h-5 w-5" />}
      width="max-w-4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <ClientIcon className="h-3.5 w-3.5 text-primary" /> Cliente
            </span>
            <select
              aria-label="Cliente"
              value={clientId}
              onChange={(event) => setClientId(event.target.value)}
              className={inputClass}
              required
            >
              <option value="">Selecciona un cliente</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <ProductIcon className="h-3.5 w-3.5 text-accent" /> Proyecto
            </span>
            <select
              aria-label="Proyecto"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              className={inputClass}
            >
              <option value="">Sin proyecto</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id} title={project.description ?? undefined}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <CalendarIcon className="h-3.5 w-3.5 text-warning" /> Emisión
            </span>
            <input
              type="date"
              value={issueDate}
              onChange={(event) => setIssueDate(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <CalendarIcon className="h-3.5 w-3.5 text-warning" /> {isInvoice ? "Vencimiento" : "Válida hasta"}
            </span>
            <input
              type="date"
              value={secondaryDate}
              onChange={(event) => setSecondaryDate(event.target.value)}
              className={inputClass}
            />
          </label>
        </div>

        {selectedProject ? (
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-[var(--hairline)] bg-background-deep px-4 py-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <FolderIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{selectedProject.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {selectedProject.description?.trim() || "Sin descripción registrada para este proyecto."}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
              <span className="rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-primary">
                {PROJECT_STATUS_LABEL[selectedProject.status] ?? selectedProject.status}
              </span>
              {selectedProject.start_date ? <span>Inicio {formatDate(selectedProject.start_date)}</span> : null}
              <a
                href="/projects"
                target="_blank"
                rel="noreferrer"
                className="text-accent hover:text-accent/80"
              >
                Ver proyecto
              </a>
            </div>
          </div>
        ) : (
          <p className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
            Sin proyecto: el documento se factura al cliente, pero no se imputa a la rentabilidad de un proyecto.
            Puedes crear o revisar proyectos en{" "}
            <a
              href="/projects"
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:text-secondary"
            >
              /projects
            </a>
            .
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Líneas</span>
            <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[9px] text-muted-foreground">
              {lines.length}
            </span>
            <select
              aria-label="Agregar producto del catálogo"
              value=""
              onChange={(event) => addProductLine(event.target.value)}
              className="h-8 max-w-[230px] rounded-md border border-primary/40 bg-primary/10 px-2 font-mono text-[10px] uppercase tracking-wider text-primary outline-none focus:border-primary"
            >
              <option value="">+ Agregar producto</option>
              {products
                .filter((product) => product.active)
                .map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} · {formatMoney(product.unitPrice)}
                  </option>
                ))}
            </select>
          </div>
          <label className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Estado</span>
            <select
              aria-label="Estado"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="h-9 rounded-md border border-border bg-background-deep px-2 text-xs text-foreground outline-none focus:border-primary"
            >
              {isInvoice ? (
                <>
                  <option value="draft">Borrador</option>
                  <option value="issued">Emitida</option>
                </>
              ) : (
                <>
                  <option value="draft">Borrador</option>
                  <option value="sent">Enviada</option>
                  <option value="accepted">Aceptada</option>
                  <option value="rejected">Rechazada</option>
                  <option value="expired">Vencida</option>
                </>
              )}
            </select>
          </label>
        </div>

        <div className="space-y-3">
          {lines.map((line, index) => {
            const subtotal = line.quantity * line.unitPrice;
            return (
              <div
                key={line.id}
                className="rounded-lg border border-border bg-background-deep p-3"
              >
                <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.8fr)_80px_100px_80px_auto] lg:items-end">
                  <label className="block space-y-1">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                      Producto {index + 1}
                    </span>
                    <select
                      aria-label={`Producto ${index + 1}`}
                      value={line.productId ?? ""}
                      onChange={(event) => applyProduct(line.id, event.target.value)}
                      className={inputClass}
                    >
                      <option value="">Personalizado</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                      Descripción
                    </span>
                    <input
                      value={line.description}
                      onChange={(event) => updateLine(line.id, { description: event.target.value })}
                      className={inputClass}
                      placeholder="Detalle de la línea"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Cant.</span>
                    <input
                      type="number"
                      min={0.01}
                      step="0.01"
                      value={line.quantity}
                      onChange={(event) => updateLine(line.id, { quantity: Number(event.target.value) })}
                      className={inputClass}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Precio</span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={line.unitPrice}
                      onChange={(event) => updateLine(line.id, { unitPrice: Number(event.target.value) })}
                      className={inputClass}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">IVA %</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={line.taxRate}
                      onChange={(event) => updateLine(line.id, { taxRate: Number(event.target.value) })}
                      className={inputClass}
                    />
                  </label>
                  <button
                    type="button"
                    aria-label={`Eliminar línea ${index + 1}`}
                    disabled={lines.length === 1}
                    onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))}
                    className="flex h-10 w-10 items-center justify-center rounded-md border border-border text-muted-foreground hover:border-destructive hover:text-destructive disabled:opacity-40"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2 text-right font-mono text-[10px] text-muted-foreground">
                  Subtotal línea: <span className="text-foreground">{formatMoney(subtotal)}</span>
                </p>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setLines((current) => [...current, emptyLine()])}
            className="flex items-center gap-2 rounded-md border border-dashed border-primary/40 px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-primary hover:bg-primary/10"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Agregar línea
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <label className="block space-y-1.5">
            <span className={labelClass}>
              <QuoteIcon className="h-3.5 w-3.5 text-muted-foreground" /> Notas
            </span>
            <textarea
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className={areaClass}
              placeholder="Condiciones de pago, alcance o referencias"
            />
          </label>

          <dl className="space-y-2 rounded-lg border border-[var(--hairline)] bg-background-deep p-4 text-sm">
            <div className="flex items-center justify-between text-muted-foreground">
              <dt>Subtotal</dt>
              <dd className="font-mono text-foreground">{formatMoney(totals.subtotal)}</dd>
            </div>
            <div className="flex items-center justify-between text-muted-foreground">
              <dt>IVA</dt>
              <dd className="font-mono text-foreground">{formatMoney(totals.tax)}</dd>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-2">
              <dt className="font-mono text-[10px] uppercase tracking-wider text-primary">Total</dt>
              <dd className="font-mono text-lg font-semibold text-primary">{formatMoney(totals.total)}</dd>
            </div>
          </dl>
        </div>

        {fieldError(error)}
        <DialogActions
          pending={pending}
          onClose={onClose}
          submitLabel={initial ? "Guardar cambios" : isInvoice ? "Crear factura" : "Crear cotización"}
        />
      </form>
    </ModalShell>
  );
}

/* ------------------------------------------------------------------ */
/* Detalle de factura                                                  */
/* ------------------------------------------------------------------ */

export function InvoiceDetailDialog({
  invoice,
  client,
  projectName,
  projectDescription,
  payments,
  onClose,
  onAddPayment,
  onEdit,
  onIssue,
  onVoid,
}: {
  invoice: Invoice | null;
  client: Client | undefined;
  projectName: string | null;
  projectDescription: string | null;
  payments: Payment[];
  onClose: () => void;
  onAddPayment: () => void;
  onEdit: () => void;
  onIssue: () => void;
  onVoid: () => void;
}) {
  if (!invoice) return null;

  const totals = documentTotals(invoice.lines);
  const paid = invoicePaidAmount(payments, invoice.id);
  const balance = invoiceBalance(invoice, payments);
  const meta = INVOICE_STATUS_META[invoiceDisplayStatus(invoice, payments)];
  const canPay = invoice.status === "issued" && balance > 0;
  const canVoid = invoice.status === "issued" && payments.length === 0;

  return (
    <ModalShell
      open
      onClose={onClose}
      title={invoice.number}
      subtitle={`Factura · ${meta.label}`}
      icon={<ReceiptIcon className="h-5 w-5" />}
      width="max-w-3xl"
    >
      <div className="space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Cliente</p>
            <p className="mt-1 text-sm font-semibold text-foreground">{client?.name ?? "Cliente no encontrado"}</p>
            {projectName ? (
              <div className="mt-1">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <ProductIcon className="h-3.5 w-3.5 text-accent" />
                  {projectName}
                </p>
                {projectDescription ? (
                  <p className="mt-0.5 max-w-xl text-[11px] leading-relaxed text-muted-foreground">
                    {projectDescription}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
          <span className={cn("rounded-full border px-3 py-1 font-mono text-[10px]", meta.pill)}>{meta.label}</span>
        </div>

        <div className="grid gap-3 rounded-lg border border-[var(--hairline)] bg-background-deep p-4 sm:grid-cols-3">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Emisión</p>
            <p className="mt-1 font-mono text-sm text-foreground">{formatDate(invoice.issueDate)}</p>
          </div>
          <div>
            <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Vencimiento</p>
            <p className="mt-1 font-mono text-sm text-foreground">{formatDate(invoice.dueDate)}</p>
          </div>
          <div>
            <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Saldo</p>
            <p className="mt-1 font-mono text-sm font-semibold text-warning">{formatMoney(balance)}</p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-border bg-background-deep text-left">
                <th className="px-4 py-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Descripción</th>
                <th className="px-4 py-2 text-right font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Cant.</th>
                <th className="px-4 py-2 text-right font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Precio</th>
                <th className="px-4 py-2 text-right font-mono text-[9px] uppercase tracking-wider text-muted-foreground">IVA</th>
                <th className="px-4 py-2 text-right font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Total</th>
              </tr>
            </thead>
            <tbody>
              {invoice.lines.map((line) => {
                const subtotal = line.quantity * line.unitPrice;
                const total = subtotal * (1 + line.taxRate / 100);
                return (
                  <tr key={line.id} className="border-b border-border/70 last:border-0">
                    <td className="px-4 py-2.5 text-foreground">{line.description}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-muted-foreground">{line.quantity}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-muted-foreground">{formatMoney(line.unitPrice)}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-muted-foreground">{line.taxRate}%</td>
                    <td className="px-4 py-2.5 text-right font-mono text-foreground">{formatMoney(total)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-background-deep">
              <tr>
                <td colSpan={4} className="px-4 py-2 text-right font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Subtotal
                </td>
                <td className="px-4 py-2 text-right font-mono text-foreground">{formatMoney(totals.subtotal)}</td>
              </tr>
              <tr>
                <td colSpan={4} className="px-4 py-2 text-right font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  IVA
                </td>
                <td className="px-4 py-2 text-right font-mono text-foreground">{formatMoney(totals.tax)}</td>
              </tr>
              <tr>
                <td colSpan={4} className="px-4 py-2 text-right font-mono text-[10px] uppercase tracking-wider text-primary">
                  Total
                </td>
                <td className="px-4 py-2 text-right font-mono text-base font-semibold text-primary">
                  {formatMoney(totals.total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {invoice.notes ? (
          <p className="rounded-md border border-border bg-background-deep px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            {invoice.notes}
          </p>
        ) : null}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Pagos ({payments.length})
            </p>
            <p className="font-mono text-[10px] text-success">Pagado {formatMoney(paid)}</p>
          </div>
          {payments.length === 0 ? (
            <p className="rounded-md border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
              Todavía no hay pagos registrados para esta factura.
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {payments.map((payment) => (
                <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                  <span className="flex items-center gap-2 text-foreground">
                    <PaymentIcon className="h-3.5 w-3.5 text-success" />
                    {formatDate(payment.date)} · {PAYMENT_METHOD_LABEL[payment.method]}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="font-mono text-muted-foreground">{payment.reference || "Sin referencia"}</span>
                    <span className="font-mono font-semibold text-success">{formatMoney(payment.amount)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-5">
          {invoice.status === "draft" ? (
            <>
              <button
                type="button"
                onClick={onEdit}
                className="flex items-center gap-2 rounded-md border border-border px-4 py-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground"
              >
                <PencilIcon className="h-3.5 w-3.5" />
                Editar
              </button>
              <button
                type="button"
                onClick={onIssue}
                className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary"
              >
                <CheckIcon className="h-3.5 w-3.5" />
                Emitir factura
              </button>
            </>
          ) : null}
          {canPay ? (
            <button
              type="button"
              onClick={onAddPayment}
              className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary"
            >
              <PaymentIcon className="h-3.5 w-3.5" />
              Registrar pago
            </button>
          ) : null}
          {canVoid ? (
            <button
              type="button"
              onClick={onVoid}
              className="flex items-center gap-2 rounded-md border border-border px-4 py-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:border-destructive hover:text-destructive"
            >
              <AlertIcon className="h-3.5 w-3.5" />
              Anular
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-2 rounded-md border border-border px-4 py-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground"
          >
            <EyeIcon className="h-3.5 w-3.5" />
            Cerrar
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
