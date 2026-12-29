import { z } from 'zod';

export const invoiceListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  sort: z.enum(['code', 'status', 'createdAt', 'dueDate', 'total']).optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
  status: z.enum(['all', 'paid', 'pending', 'disputed']).default('all'),
});

export type InvoiceListParams = z.infer<typeof invoiceListSchema>;

export interface InvoiceItem {
  id: string;
  kind: string;
  description: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
  sortOrder: number;
}

export interface InvoicePayment {
  id: string;
  status: string;
  amount: string;
  provider: string;
  reference: string | null;
  receiptNo: string | null;
  receivedAt: string | null;
}

export interface Invoice {
  id: string;
  code: string;
  status: string;
  subtotal: string;
  discount: string;
  tax: string;
  total: string;
  paidAmount: string;
  balance: string;
  issuedAt: string | null;
  issuedAtBs: string | null;
  dueDate: string | null;
  dueDateBs: string | null;
  paidAt: string | null;
  paidAtBs: string | null;
  disputeReason: string | null;
  customer: {
    id: string;
    code: string;
    name: string;
  };
  serviceRequest: {
    id: string;
    code: string;
  };
  items: InvoiceItem[];
  payments: InvoicePayment[];
}

/** Minimal slice of `GET /service-requests/:id` used to show vehicle + service summary on invoice rows. */
export interface InvoiceServiceRequestSummary {
  id: string;
  code: string;
  title: string;
  vehicle: {
    id: string;
    code: string;
    name: string;
    plateNumber: string;
  } | null;
}

export interface InvoiceListResponse {
  data: Invoice[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface InvoiceSummary {
  settled: string;
  pendingBalance: string;
  annualBilled: string;
  fiscalYear: string;
}

export interface DisputeInvoiceInput {
  reason: string;
}

export interface ExportJob {
  jobId: string;
  status: string;
}

export interface ExportJobStatus {
  status: 'QUEUED' | 'PROCESSING' | 'READY' | 'FAILED' | string;
  kind?: string;
  downloadUrl?: string;
  expiresInSeconds?: number;
  error?: string;
}

export interface ReceiptResult {
  downloadUrl: string;
  expiresInSeconds: number;
}
