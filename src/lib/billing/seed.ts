import type {
  BillingState,
  Client,
  DocumentLine,
  Expense,
  Invoice,
  Payment,
  Product,
  Quote,
} from "@/lib/billing/types";

/**
 * Datos demo del MVP. Los importes y estados son realistas para poder ver
 * gráficas, cobros y rentabilidad desde el primer render.
 * Persisten en localStorage; el esquema para Supabase está en supabase/billing_schema.sql.
 */

export const BILLING_STORAGE_KEY = "proyectyzr.billing.v1";

/** Proyecto demo ya existente en Supabase (Sistema de Registro). */
export const DEMO_PROJECT_ID = "d5f4f143-caa1-4b38-afda-2eba1ae90c75";

const pad = (value: number) => String(value).padStart(2, "0");
const iso = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const today = new Date();

function addDays(days: number): string {
  const date = new Date(today);
  date.setDate(date.getDate() + days);
  return iso(date);
}

function monthDay(monthOffset: number, day: number): string {
  return iso(new Date(today.getFullYear(), today.getMonth() + monthOffset, day));
}

const YEAR = today.getFullYear();

const clients: Client[] = [
  {
    id: "cli_monrys",
    name: "Monrys Capital",
    taxId: "J-40123456-7",
    contact: "Ana Torres",
    email: "ana@monryscapital.com",
    phone: "+58 412-555-0101",
    address: "Torre Delta, piso 12, Caracas",
    status: "active",
    notes: "Cliente ancla. Facturación mensual y proyectos por hitos.",
    createdAt: monthDay(-8, 3),
  },
  {
    id: "cli_atlantic",
    name: "Grupo Atlantic",
    taxId: "J-30987654-1",
    contact: "Luis Paredes",
    email: "luis@grupoatlantic.com",
    phone: "+58 414-555-0202",
    address: "Av. Principal, edificio Atlántico, Valencia",
    status: "active",
    notes: "Mantenimiento mensual con renovación trimestral.",
    createdAt: monthDay(-7, 12),
  },
  {
    id: "cli_delta",
    name: "Inversiones Delta",
    taxId: "J-29876543-2",
    contact: "Marta Ruiz",
    email: "marta@inversionesdelta.com",
    phone: "+58 424-555-0303",
    address: "Calle 5, centro empresarial Delta, Barquisimeto",
    status: "active",
    notes: "Auditoría de procesos y acompañamiento estratégico.",
    createdAt: monthDay(-5, 8),
  },
  {
    id: "cli_norte",
    name: "Estudio Norte",
    taxId: "J-31234567-8",
    contact: "Carla Méndez",
    email: "carla@estudionorte.com",
    phone: "+58 416-555-0404",
    address: "Zona industrial Norte, Maracaibo",
    status: "inactive",
    notes: "Cotización rechazada. Reactivar en el próximo trimestre.",
    createdAt: monthDay(-4, 21),
  },
];

const products: Product[] = [
  {
    id: "prod_consultoria",
    name: "Consultoría estratégica",
    description: "Acompañamiento por hora en planificación y procesos.",
    unit: "hora",
    unitPrice: 45,
    taxRate: 16,
    active: true,
  },
  {
    id: "prod_desarrollo",
    name: "Desarrollo web",
    description: "Implementación de módulos y portal de clientes.",
    unit: "proyecto",
    unitPrice: 1200,
    taxRate: 16,
    active: true,
  },
  {
    id: "prod_mantenimiento",
    name: "Mantenimiento mensual",
    description: "Soporte, respaldo y actualizaciones del sistema.",
    unit: "mes",
    unitPrice: 250,
    taxRate: 16,
    active: true,
  },
  {
    id: "prod_licencia",
    name: "Licencia ProyectYZR",
    description: "Licencia de usuario para el centro de control.",
    unit: "licencia",
    unitPrice: 99,
    taxRate: 16,
    active: true,
  },
  {
    id: "prod_auditoria",
    name: "Auditoría de procesos",
    description: "Diagnóstico, hallazgos y plan de mejora.",
    unit: "servicio",
    unitPrice: 680,
    taxRate: 16,
    active: true,
  },
];

let lineSequence = 0;
function line(
  productId: string | null,
  description: string,
  quantity: number,
  unitPrice: number,
  taxRate = 16
): DocumentLine {
  lineSequence += 1;
  return {
    id: `line_seed_${lineSequence}`,
    productId,
    description,
    quantity,
    unitPrice,
    taxRate,
  };
}

const quotes: Quote[] = [
  {
    id: "quote_1",
    number: `COT-${YEAR}-0001`,
    clientId: "cli_monrys",
    projectId: DEMO_PROJECT_ID,
    issueDate: monthDay(-2, 20),
    validUntil: addDays(45),
    status: "accepted",
    lines: [
      line("prod_consultoria", "Consultoría estratégica", 40, 45),
      line("prod_desarrollo", "Desarrollo web", 1, 1200),
    ],
    notes: "Aceptada por el cliente. Lista para convertir en factura.",
    createdAt: monthDay(-2, 20),
  },
  {
    id: "quote_2",
    number: `COT-${YEAR}-0002`,
    clientId: "cli_atlantic",
    projectId: null,
    issueDate: addDays(-10),
    validUntil: addDays(20),
    status: "sent",
    lines: [
      line("prod_mantenimiento", "Mantenimiento mensual", 6, 250),
      line("prod_licencia", "Licencia ProyectYZR", 5, 99),
    ],
    notes: "Pendiente de aprobación por gerencia.",
    createdAt: addDays(-10),
  },
  {
    id: "quote_3",
    number: `COT-${YEAR}-0003`,
    clientId: "cli_delta",
    projectId: null,
    issueDate: addDays(-2),
    validUntil: addDays(28),
    status: "draft",
    lines: [line("prod_auditoria", "Auditoría de procesos", 1, 680)],
    notes: "Falta confirmar alcance con el cliente.",
    createdAt: addDays(-2),
  },
  {
    id: "quote_4",
    number: `COT-${YEAR}-0004`,
    clientId: "cli_norte",
    projectId: null,
    issueDate: monthDay(-3, 12),
    validUntil: monthDay(-2, 12),
    status: "rejected",
    lines: [line("prod_consultoria", "Consultoría estratégica", 8, 45)],
    notes: "Rechazada por presupuesto. Reactivar el próximo trimestre.",
    createdAt: monthDay(-3, 12),
  },
];

const invoices: Invoice[] = [
  {
    id: "inv_1",
    number: `FAC-${YEAR}-0001`,
    clientId: "cli_monrys",
    projectId: DEMO_PROJECT_ID,
    quoteId: null,
    issueDate: monthDay(-5, 15),
    dueDate: monthDay(-4, 15),
    status: "issued",
    lines: [
      line("prod_consultoria", "Consultoría estratégica", 20, 45),
      line("prod_desarrollo", "Desarrollo web", 1, 1200),
    ],
    notes: "Primera factura del proyecto Sistema de Registro.",
    createdAt: monthDay(-5, 15),
  },
  {
    id: "inv_2",
    number: `FAC-${YEAR}-0002`,
    clientId: "cli_atlantic",
    projectId: null,
    quoteId: null,
    issueDate: monthDay(-4, 8),
    dueDate: monthDay(-3, 8),
    status: "issued",
    lines: [
      line("prod_mantenimiento", "Mantenimiento mensual", 4, 250),
      line("prod_licencia", "Licencia ProyectYZR", 3, 99),
    ],
    notes: "Servicios recurrentes del trimestre.",
    createdAt: monthDay(-4, 8),
  },
  {
    id: "inv_3",
    number: `FAC-${YEAR}-0003`,
    clientId: "cli_delta",
    projectId: null,
    quoteId: null,
    issueDate: monthDay(-3, 12),
    dueDate: monthDay(-2, 27),
    status: "issued",
    lines: [
      line("prod_auditoria", "Auditoría de procesos", 1, 680),
      line("prod_consultoria", "Consultoría estratégica", 10, 45),
    ],
    notes: "Cobro parcial. Resto vencido, requiere seguimiento.",
    createdAt: monthDay(-3, 12),
  },
  {
    id: "inv_4",
    number: `FAC-${YEAR}-0004`,
    clientId: "cli_monrys",
    projectId: DEMO_PROJECT_ID,
    quoteId: null,
    issueDate: monthDay(-2, 5),
    dueDate: monthDay(-1, 5),
    status: "issued",
    lines: [
      line("prod_consultoria", "Consultoría estratégica", 35, 45),
      line("prod_mantenimiento", "Mantenimiento mensual", 2, 250),
    ],
    notes: "Horas de implementación y soporte del periodo.",
    createdAt: monthDay(-2, 5),
  },
  {
    id: "inv_5",
    number: `FAC-${YEAR}-0005`,
    clientId: "cli_atlantic",
    projectId: null,
    quoteId: null,
    issueDate: monthDay(-1, 18),
    dueDate: monthDay(0, 18),
    status: "issued",
    lines: [line("prod_desarrollo", "Desarrollo web", 1, 1200)],
    notes: "Anticipo del 50% recibido.",
    createdAt: monthDay(-1, 18),
  },
  {
    id: "inv_6",
    number: `FAC-${YEAR}-0006`,
    clientId: "cli_monrys",
    projectId: DEMO_PROJECT_ID,
    quoteId: null,
    issueDate: monthDay(0, 1),
    dueDate: addDays(30),
    status: "issued",
    lines: [
      line("prod_consultoria", "Consultoría estratégica", 12, 45),
      line("prod_licencia", "Licencia ProyectYZR", 2, 99),
    ],
    notes: "Factura del mes en curso, pendiente de cobro.",
    createdAt: monthDay(0, 1),
  },
  {
    id: "inv_7",
    number: `FAC-${YEAR}-0007`,
    clientId: "cli_delta",
    projectId: null,
    quoteId: null,
    issueDate: addDays(-1),
    dueDate: addDays(29),
    status: "draft",
    lines: [line("prod_auditoria", "Auditoría de procesos", 1, 680)],
    notes: "Borrador. Revisar alcance antes de emitir.",
    createdAt: addDays(-1),
  },
];

const payments: Payment[] = [
  {
    id: "pay_1",
    invoiceId: "inv_1",
    date: monthDay(-4, 10),
    amount: 2436,
    method: "transfer",
    reference: "TRF-88421",
    notes: "Pago completo de la primera factura.",
  },
  {
    id: "pay_2",
    invoiceId: "inv_2",
    date: monthDay(-3, 2),
    amount: 1504.52,
    method: "transfer",
    reference: "TRF-90114",
    notes: "Transferencia conciliada.",
  },
  {
    id: "pay_3",
    invoiceId: "inv_3",
    date: monthDay(-2, 20),
    amount: 500,
    method: "transfer",
    reference: "TRF-92308",
    notes: "Abono parcial acordado con el cliente.",
  },
  {
    id: "pay_4",
    invoiceId: "inv_4",
    date: monthDay(-1, 3),
    amount: 2407,
    method: "transfer",
    reference: "TRF-94557",
    notes: "Pago completo.",
  },
  {
    id: "pay_5",
    invoiceId: "inv_5",
    date: monthDay(0, 2),
    amount: 600,
    method: "card",
    reference: "CARD-7712",
    notes: "Anticipo del 50%.",
  },
];

const expenses: Expense[] = [
  {
    id: "exp_1",
    projectId: DEMO_PROJECT_ID,
    category: "Infraestructura",
    description: "Hosting, base de datos y respaldos",
    amount: 120,
    date: monthDay(-3, 4),
  },
  {
    id: "exp_2",
    projectId: DEMO_PROJECT_ID,
    category: "Subcontrato",
    description: "Diseño de interfaz y sistema de iconos",
    amount: 450,
    date: monthDay(-2, 16),
  },
  {
    id: "exp_3",
    projectId: DEMO_PROJECT_ID,
    category: "Operación",
    description: "Transporte y reuniones con el cliente",
    amount: 80,
    date: monthDay(-1, 9),
  },
  {
    id: "exp_4",
    projectId: DEMO_PROJECT_ID,
    category: "Herramientas",
    description: "Licencias de herramientas de desarrollo",
    amount: 300,
    date: addDays(-6),
  },
];

export function createSeedBilling(): BillingState {
  return {
    version: 1,
    clients,
    products,
    quotes,
    invoices,
    payments,
    expenses,
  };
}
