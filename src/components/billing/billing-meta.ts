import type { InvoiceComputedStatus, PaymentMethod, QuoteStatus } from "@/lib/billing/types";

export const INVOICE_STATUS_META: Record<
  InvoiceComputedStatus,
  { label: string; pill: string; dot: string }
> = {
  draft: {
    label: "Borrador",
    pill: "border-border bg-muted text-muted-foreground",
    dot: "bg-muted-foreground",
  },
  issued: {
    label: "Emitida",
    pill: "border-accent/40 bg-accent/15 text-accent",
    dot: "bg-accent",
  },
  partial: {
    label: "Abonada",
    pill: "border-warning/40 bg-warning/15 text-warning",
    dot: "bg-warning",
  },
  paid: {
    label: "Pagada",
    pill: "border-success/40 bg-success/15 text-success",
    dot: "bg-success",
  },
  overdue: {
    label: "Vencida",
    pill: "border-destructive/40 bg-destructive/15 text-destructive",
    dot: "bg-destructive",
  },
  void: {
    label: "Anulada",
    pill: "border-border bg-background-deep text-muted-foreground line-through",
    dot: "bg-border",
  },
};

export const QUOTE_STATUS_META: Record<QuoteStatus, { label: string; pill: string; dot: string }> = {
  draft: {
    label: "Borrador",
    pill: "border-border bg-muted text-muted-foreground",
    dot: "bg-muted-foreground",
  },
  sent: {
    label: "Enviada",
    pill: "border-accent/40 bg-accent/15 text-accent",
    dot: "bg-accent",
  },
  accepted: {
    label: "Aceptada",
    pill: "border-success/40 bg-success/15 text-success",
    dot: "bg-success",
  },
  rejected: {
    label: "Rechazada",
    pill: "border-destructive/40 bg-destructive/15 text-destructive",
    dot: "bg-destructive",
  },
  expired: {
    label: "Vencida",
    pill: "border-warning/40 bg-warning/15 text-warning",
    dot: "bg-warning",
  },
  converted: {
    label: "Convertida",
    pill: "border-primary/40 bg-primary/15 text-primary",
    dot: "bg-primary",
  },
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  transfer: "Transferencia",
  cash: "Efectivo",
  card: "Tarjeta",
  check: "Cheque",
  other: "Otro",
};

export const CLIENT_STATUS_LABEL: Record<string, string> = {
  active: "Activo",
  inactive: "Inactivo",
};
