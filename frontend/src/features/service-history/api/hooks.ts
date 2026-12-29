'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { serviceHistoryKeys } from './queries';
import type {
  ServiceHistoryListResponse,
  ServiceHistoryListParams,
  HistoryVehicleListResponse,
  HistoryBillingSummary,
} from '../schemas/service-history';

/**
 * Service history is backed by the verified `GET /service-requests` endpoint
 * (the planned `/me/service-history` routes do not exist in the backend contract).
 */
export function useServiceHistory(params: Partial<ServiceHistoryListParams> = {}) {
  const resolved: ServiceHistoryListParams = {
    page: params.page ?? 1,
    limit: params.limit ?? 10,
    order: params.order ?? 'desc',
    ...(params.search ? { search: params.search } : {}),
    ...(params.sort ? { sort: params.sort } : {}),
    ...(params.status ? { status: params.status } : {}),
  };

  return useQuery<ServiceHistoryListResponse, ApiError>({
    queryKey: serviceHistoryKeys.list(resolved as unknown as Record<string, string>),
    queryFn: async () => {
      const queryParams = {
        page: String(resolved.page),
        limit: String(resolved.limit),
        order: resolved.order,
        ...(resolved.search ? { search: resolved.search } : {}),
        ...(resolved.sort ? { sort: resolved.sort } : {}),
        ...(resolved.status ? { status: resolved.status } : {}),
      };
      const { data, error } = await apiClient.GET('service-requests', {
        params: { query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as ServiceHistoryListResponse;
    },
  });
}

/** Latest completed request + total completed count (status=COMPLETED, sorted by completedAt desc). */
export function useCompletedServiceStats() {
  return useQuery<ServiceHistoryListResponse, ApiError>({
    queryKey: serviceHistoryKeys.completedStats,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('service-requests', {
        params: {
          query: {
            page: '1',
            limit: '1',
            status: 'COMPLETED',
            sort: 'completedAt',
            order: 'desc',
          },
        },
      });
      if (error) throw normaliseError(error);
      return data as unknown as ServiceHistoryListResponse;
    },
  });
}

/** Vehicle id → type lookup for the vehicle-type chips in the history table. */
export function useHistoryVehicles() {
  return useQuery<HistoryVehicleListResponse, ApiError>({
    queryKey: serviceHistoryKeys.vehicles,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('vehicles', {
        params: { query: { page: '1', limit: '100', order: 'desc', status: 'all' } },
      });
      if (error) throw normaliseError(error);
      return data as unknown as HistoryVehicleListResponse;
    },
  });
}

/**
 * Fiscal-year billing summary. The backend has no dedicated "total spent" field for
 * service history, so the FY annual billed figure is displayed and tracked in QUESTIONS.md.
 */
export function useHistoryBillingSummary() {
  return useQuery<HistoryBillingSummary, ApiError>({
    queryKey: serviceHistoryKeys.billingSummary,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('invoices/summary', {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: HistoryBillingSummary }).data;
    },
  });
}
