import { z } from 'zod';

export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'ESEWA' | 'KHALTI' | 'FONEPAY';

export const PAYMENT_METHOD_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'CASH', label: 'Cash' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'ESEWA', label: 'eSewa' },
  { value: 'KHALTI', label: 'Khalti' },
  { value: 'FONEPAY', label: 'Fonepay (QR)' },
];

export const paymentMethodLabel = (method: string): string =>
  PAYMENT_METHOD_OPTIONS.find((entry) => entry.value === method)?.label ?? method;

export const recordPaymentFormSchema = z.object({
  amount: z
    .string()
    .trim()
    .refine(
      (value) => /^\d+(\.\d{1,2})?$/.test(value) && Number(value) > 0,
      'Enter an amount greater than 0 (max 2 decimals)'
    ),
  method: z.enum(['CASH', 'BANK_TRANSFER', 'ESEWA', 'KHALTI', 'FONEPAY'], {
    errorMap: () => ({ message: 'Select a payment method' }),
  }),
  reference: z.string().trim().max(120, 'Reference is too long').optional(),
  receivedAt: z.string().optional(),
});

export type RecordPaymentFormInput = z.infer<typeof recordPaymentFormSchema>;

export interface RecordPaymentInput {
  amount: number;
  method: PaymentMethod;
  reference?: string;
  receivedAt?: string;
}

export interface IssueInvoiceInput {
  dueDate?: string;
}

export interface RecordedPayment {
  id: string;
  invoiceId: string;
  method: PaymentMethod;
  status: string;
  amount: string;
  reference: string | null;
  receiptNo: string | null;
  receivedAt: string | null;
}

export interface PaymentInvoice {
  id: string;
  code: string;
  status: string;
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
}

export interface PaymentListResponse {
  data: PaymentInvoice[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export type PaymentStatusFilter = 'all' | 'paid' | 'pending' | 'disputed';

/** Minimal slice of `GET /service-requests/:id` used to show vehicle + service on payment rows. */
export interface PaymentServiceRequestSummary {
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

export interface PaymentStatusDisplay {
  label: string;
  tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
}

/** Admin-facing label/tone for the invoice status shown in the Payment Status column. */
export function getPaymentStatusDisplay(status: string): PaymentStatusDisplay {
  switch (status) {
    case 'PAID':
      return { label: 'Paid', tone: 'success' };
    case 'ISSUED':
      return { label: 'Unpaid', tone: 'warning' };
    case 'DISPUTED':
      return { label: 'Disputed', tone: 'danger' };
    case 'DRAFT':
      return { label: 'Not Requested', tone: 'neutral' };
    case 'VOID':
      return { label: 'Void', tone: 'neutral' };
    default:
      return { label: status, tone: 'neutral' };
  }
}
