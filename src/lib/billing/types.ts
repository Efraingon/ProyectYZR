/** Dominio de facturación. Referencia proyectos y clientes por id, nunca duplica sus datos. */

export type ClientStatus = "active" | "inactive";

export interface Client {
  id: string;
  name: string;
  taxId: string;
  contact: string;
  email: string;
  phone: string;
  address: string;
  status: ClientStatus;
  notes: string;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  unit: string;
  unitPrice: number;
  taxRate: number;
  active: boolean;
}

export interface DocumentLine {
  id: string;
  productId: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
}

export type QuoteStatus = "draft" | "sent" | "accepted" | "rejected" | "expired" | "converted";

export interface Quote {
  id: string;
  number: string;
  clientId: string;
  projectId: string | null;
  issueDate: string;
  validUntil: string;
  status: QuoteStatus;
  lines: DocumentLine[];
  notes: string;
  createdAt: string;
}

/** Estado editable de la factura; el estado mostrado se deriva de pagos y vencimiento. */
export type InvoiceBaseStatus = "draft" | "issued" | "void";

export interface Invoice {
  id: string;
  number: string;
  clientId: string;
  projectId: string | null;
  quoteId: string | null;
  issueDate: string;
  dueDate: string;
  status: InvoiceBaseStatus;
  lines: DocumentLine[];
  notes: string;
  createdAt: string;
}

export type PaymentMethod = "transfer" | "cash" | "card" | "check" | "other";

export interface Payment {
  id: string;
  invoiceId: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  reference: string;
  notes: string;
}

export interface Expense {
  id: string;
  projectId: string;
  category: string;
  description: string;
  amount: number;
  date: string;
}

export interface BillingState {
  version: 1;
  clients: Client[];
  products: Product[];
  quotes: Quote[];
  invoices: Invoice[];
  payments: Payment[];
  expenses: Expense[];
}

export type InvoiceComputedStatus = "draft" | "issued" | "partial" | "paid" | "overdue" | "void";

export interface DocumentTotals {
  subtotal: number;
  tax: number;
  total: number;
}

export interface ProjectBillingSummary {
  projectId: string;
  budget: number;
  invoiced: number;
  collected: number;
  pending: number;
  costs: number;
  margin: number;
  marginPct: number;
  invoiceCount: number;
  paidCount: number;
  overdue: number;
}
