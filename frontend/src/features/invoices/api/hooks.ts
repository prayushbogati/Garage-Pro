'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { invoiceKeys } from './queries';
import type {
  Invoice,
  InvoiceListResponse,
  InvoiceListParams,
  InvoiceSummary,
  DisputeInvoiceInput,
  ExportJob,
  ExportJobStatus,
  ReceiptResult,
  InvoiceServiceRequestSummary,
} from '../schemas/invoice';

export function useInvoices(params: Partial<InvoiceListParams> = {}) {
  const resolved: InvoiceListParams = {
    page: params.page ?? 1,
    limit: params.limit ?? 10,
    order: params.order ?? 'desc',
    status: params.status ?? 'all',
    ...(params.search ? { search: params.search } : {}),
    ...(params.sort ? { sort: params.sort } : {}),
  };

  return useQuery<InvoiceListResponse, ApiError>({
    queryKey: invoiceKeys.list(resolved as unknown as Record<string, string>),
    queryFn: async () => {
      const queryParams = {
        page: String(resolved.page),
        limit: String(resolved.limit),
        order: resolved.order,
        status: resolved.status,
        ...(resolved.search ? { search: resolved.search } : {}),
        ...(resolved.sort ? { sort: resolved.sort } : {}),
      };

      const { data, error } = await apiClient.GET('invoices', {
        params: { query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as InvoiceListResponse;
    },
  });
}

export function useInvoiceSummary() {
  return useQuery<InvoiceSummary, ApiError>({
    queryKey: invoiceKeys.summary,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('invoices/summary', {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: InvoiceSummary }).data;
    },
  });
}

export function useInvoiceDetail(id: string) {
  return useQuery<Invoice, ApiError>({
    queryKey: invoiceKeys.detail(id),
    queryFn: async () => {
      const { data, error } = await apiClient.GET(`invoices/${id}`, {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: Invoice }).data;
    },
    enabled: !!id,
  });
}

export function useDisputeInvoice() {
  const queryClient = useQueryClient();

  return useMutation<Invoice, ApiError, { id: string; input: DisputeInvoiceInput }>({
    mutationFn: async ({ id, input }) => {
      const { data, error } = await apiClient.POST(`invoices/${id}/dispute`, {
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: Invoice }).data;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: invoiceKeys.summary });
    },
  });
}

export function useExportStatement() {
  const queryClient = useQueryClient();

  return useMutation<ExportJob, ApiError, void>({
    mutationFn: async () => {
      const { data, error } = await apiClient.POST('invoices/statement', {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: ExportJob }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
    },
  });
}

export function useExportJobStatus(jobId: string | null) {
  return useQuery<ExportJobStatus, ApiError>({
    queryKey: [...invoiceKeys.summary, 'export', jobId],
    queryFn: async () => {
      const { data, error } = await apiClient.GET(`exports/${jobId}`, {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: ExportJobStatus }).data;
    },
    enabled: !!jobId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === 'READY' || status === 'FAILED') return false;
      return 1500;
    },
  });
}

/**
 * Read-join for the vehicle name and service title of an invoice row.
 * The invoice list only returns `serviceRequest: { id, code }`, so the linked
 * request (owned by the signed-in customer) is fetched from the verified route.
 */
export function useInvoiceServiceRequest(id: string | null | undefined) {
  return useQuery<InvoiceServiceRequestSummary, ApiError>({
    queryKey: invoiceKeys.serviceRequest(id ?? ''),
    queryFn: async () => {
      const { data, error } = await apiClient.GET(`service-requests/${id}`, {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: InvoiceServiceRequestSummary }).data;
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useInvoiceReceipt() {
  return useMutation<ReceiptResult, ApiError, string>({
    mutationFn: async (id) => {
      const { data, error } = await apiClient.GET(`invoices/${id}/receipt`, {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: ReceiptResult }).data;
    },
  });
}
