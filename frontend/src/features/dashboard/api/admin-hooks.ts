'use client';

import { useQueries, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { dashboardKeys } from './queries';
import type {
  AdminDashboardCustomerDetail,
  AdminDashboardResponse,
  AdminMechanicListResponse,
  AdminRecentCustomerListResponse,
  AdminRecentVehicleListResponse,
} from '../schemas/admin';

export function useAdminDashboard() {
  return useQuery<AdminDashboardResponse, ApiError>({
    queryKey: dashboardKeys.admin,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('dashboard/admin', {});
      if (error) throw normaliseError(error);
      return data as unknown as AdminDashboardResponse;
    },
  });
}

/** Read-joins customer detail (vehicle count) for recent customers shown on the dashboard. */
export function useAdminCustomerVehicleCounts(ids: string[]) {
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: dashboardKeys.adminCustomerDetail(id),
      queryFn: async (): Promise<AdminDashboardCustomerDetail> => {
        const { data, error } = await apiClient.GET('customers/{id}', {
          params: { path: { id } },
        });
        if (error) throw normaliseError(error);
        return (data as unknown as { data: AdminDashboardCustomerDetail }).data;
      },
      enabled: !!id,
    })),
  });
}

export function useAdminRecentCustomers() {
  return useQuery<AdminRecentCustomerListResponse, ApiError>({
    queryKey: dashboardKeys.adminRecentCustomers,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('customers', {
        params: { query: { page: '1', limit: '5', sort: 'createdAt', order: 'desc' } },
      });
      if (error) throw normaliseError(error);
      return data as unknown as AdminRecentCustomerListResponse;
    },
  });
}

export function useAdminRecentVehicles() {
  return useQuery<AdminRecentVehicleListResponse, ApiError>({
    queryKey: dashboardKeys.adminRecentVehicles,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('vehicles', {
        params: { query: { page: '1', limit: '5', order: 'desc', status: 'all' } },
      });
      if (error) throw normaliseError(error);
      return data as unknown as AdminRecentVehicleListResponse;
    },
  });
}

/** Read-joins active mechanics for specialization + phone on the dashboard team table. */
export function useAdminMechanicsLookup() {
  return useQuery<AdminMechanicListResponse, ApiError>({
    queryKey: dashboardKeys.adminMechanics,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('mechanics', {
        params: { query: { page: '1', limit: '100', status: 'active' } },
      });
      if (error) throw normaliseError(error);
      return data as unknown as AdminMechanicListResponse;
    },
  });
}
