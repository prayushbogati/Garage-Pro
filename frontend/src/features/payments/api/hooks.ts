'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { paymentKeys } from './queries';
import type {
  ExportJob,
  ExportJobStatus,
  IssueInvoiceInput,
  PaymentInvoice,
  PaymentListResponse,
  PaymentServiceRequestSummary,
  PaymentStatusFilter,
  RecordPaymentInput,
  RecordedPayment,
} from '../schemas/payment';

export interface AdminPaymentsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: PaymentStatusFilter;
  sort?: string;
  order?: 'asc' | 'desc';
}

export function useAdminPayments(params: AdminPaymentsParams = {}) {
  const resolved = {
    page: params.page ?? 1,
    limit: params.limit ?? 6,
    status: params.status ?? 'all',
    order: params.order ?? 'desc',
    ...(params.search ? { search: params.search } : {}),
    ...(params.sort ? { sort: params.sort } : {}),
  };

  return useQuery<PaymentListResponse, ApiError>({
    queryKey: paymentKeys.list(resolved as unknown as Record<string, string>),
    queryFn: async () => {
      const query: Record<string, string> = {
        page: String(resolved.page),
        limit: String(resolved.limit),
        status: resolved.status,
        order: resolved.order,
        ...(resolved.search ? { search: resolved.search } : {}),
        ...(resolved.sort ? { sort: resolved.sort } : {}),
      };
      const { data, error } = await apiClient.GET('admin/payments', {
        params: { query },
      });
      if (error) throw normaliseError(error);
      return data as unknown as PaymentListResponse;
    },
  });
}

/** Read-join for the vehicle + service title of an invoice row (list only returns SR id/code). */
export function usePaymentServiceRequest(id: string | null | undefined) {
  return useQuery<PaymentServiceRequestSummary, ApiError>({
    queryKey: paymentKeys.serviceRequest(id ?? ''),
    queryFn: async () => {
      const { data, error } = await apiClient.GET(`service-requests/${id}`, {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: PaymentServiceRequestSummary }).data;
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
}

function invalidatePaymentData(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: paymentKeys.all });
  queryClient.invalidateQueries({ queryKey: ['invoices'] });
  queryClient.invalidateQueries({ queryKey: ['service-requests'] });
  queryClient.invalidateQueries({ queryKey: ['dashboard'] });
}

export function useIssueInvoice() {
  const queryClient = useQueryClient();
  return useMutation<PaymentInvoice, ApiError, { id: string; input: IssueInvoiceInput }>({
    mutationFn: async ({ id, input }) => {
      const { data, error } = await apiClient.POST(`invoices/${id}/issue`, {
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: PaymentInvoice }).data;
    },
    onSuccess: () => invalidatePaymentData(queryClient),
  });
}

export function useRecordPayment() {
  const queryClient = useQueryClient();
  return useMutation<
    RecordedPayment,
    ApiError,
    { invoiceId: string; input: RecordPaymentInput; idempotencyKey: string }
  >({
    mutationFn: async ({ invoiceId, input, idempotencyKey }) => {
      const { data, error } = await apiClient.POST(`invoices/${invoiceId}/record-payment`, {
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: RecordedPayment }).data;
    },
    onSuccess: () => invalidatePaymentData(queryClient),
  });
}

export function useExportLedger() {
  return useMutation<ExportJob, ApiError, void>({
    mutationFn: async () => {
      const { data, error } = await apiClient.POST('admin/payments/export', {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: ExportJob }).data;
    },
  });
}

export function useExportJobStatus(jobId: string | null, stopped = false) {
  return useQuery<ExportJobStatus, ApiError>({
    queryKey: [...paymentKeys.export(jobId), stopped],
    queryFn: async () => {
      const { data, error } = await apiClient.GET(`exports/${jobId}`, {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: ExportJobStatus }).data;
    },
    enabled: !!jobId && !stopped,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === 'READY' || status === 'FAILED') return false;
      return 1500;
    },
  });
}
