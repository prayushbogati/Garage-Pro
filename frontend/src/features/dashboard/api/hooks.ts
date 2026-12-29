'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { dashboardKeys } from './queries';
import type {
  DashboardServiceRequestListResponse,
  DashboardVehicleListResponse,
} from '../schemas/dashboard';

export function useDashboardRequests(params: { page?: number; limit?: number } = {}) {
  const resolved = {
    page: params.page ?? 1,
    limit: params.limit ?? 5,
  };
  const queryParams = {
    page: String(resolved.page),
    limit: String(resolved.limit),
    order: 'desc',
  };

  return useQuery<DashboardServiceRequestListResponse, ApiError>({
    queryKey: dashboardKeys.customerRequests(queryParams),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('service-requests', {
        params: { query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as DashboardServiceRequestListResponse;
    },
  });
}

/** Vehicle id → type lookup for the vehicle-type chips in the dashboard table. */
export function useDashboardVehicles() {
  return useQuery<DashboardVehicleListResponse, ApiError>({
    queryKey: dashboardKeys.vehicles,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('vehicles', {
        params: { query: { page: '1', limit: '100', order: 'desc', status: 'all' } },
      });
      if (error) throw normaliseError(error);
      return data as unknown as DashboardVehicleListResponse;
    },
  });
}
