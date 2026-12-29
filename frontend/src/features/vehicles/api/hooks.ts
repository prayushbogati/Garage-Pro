'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { vehicleKeys } from './queries';
import type {
  Vehicle,
  VehicleListResponse,
  CreateVehicleInput,
  UpdateVehicleInput,
  VehicleListParams,
  VehicleServiceLogEntry,
  VehicleStatsResponse,
  VehicleCustomerOptionsResponse,
} from '../schemas/vehicle';

const basePath = 'vehicles';

export function useVehicles(params: Partial<VehicleListParams> = {}) {
  const resolved: VehicleListParams = {
    page: params.page ?? 1,
    limit: params.limit ?? 10,
    order: params.order ?? 'desc',
    status: params.status ?? 'all',
    ...(params.search ? { search: params.search } : {}),
    ...(params.sort ? { sort: params.sort } : {}),
    ...(params.type ? { type: params.type } : {}),
  };

  return useQuery<VehicleListResponse, ApiError>({
    queryKey: vehicleKeys.list(resolved as unknown as Record<string, string>),
    queryFn: async () => {
      const queryParams = {
        page: String(resolved.page),
        limit: String(resolved.limit),
        order: resolved.order,
        status: resolved.status,
        ...(resolved.search ? { search: resolved.search } : {}),
        ...(resolved.sort ? { sort: resolved.sort } : {}),
        ...(resolved.type ? { type: resolved.type } : {}),
      };

      const { data, error } = await apiClient.GET(basePath, {
        params: { query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as VehicleListResponse;
    },
  });
}

export function useVehicle(id: string) {
  return useQuery<Vehicle, ApiError>({
    queryKey: vehicleKeys.detail(id),
    queryFn: async () => {
      const { data, error } = await apiClient.GET(`${basePath}/{id}`, {
        params: { path: { id } },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: Vehicle }).data;
    },
    enabled: !!id,
  });
}

export function useVehicleServiceLog(id: string) {
  return useQuery<VehicleServiceLogEntry[], ApiError>({
    queryKey: vehicleKeys.serviceLog(id),
    queryFn: async () => {
      const { data, error } = await apiClient.GET(`${basePath}/{id}/service-log`, {
        params: { path: { id } },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: VehicleServiceLogEntry[] }).data;
    },
    enabled: !!id,
  });
}

export function useVehicleStats() {
  return useQuery<VehicleStatsResponse, ApiError>({
    queryKey: vehicleKeys.stats,
    queryFn: async () => {
      const { data, error } = await apiClient.GET(`${basePath}/stats`, {});
      if (error) throw normaliseError(error);
      return data as unknown as VehicleStatsResponse;
    },
  });
}

/** Active customers for the admin vehicle registration owner picker. */
export function useVehicleCustomerOptions(enabled = true) {
  return useQuery<VehicleCustomerOptionsResponse, ApiError>({
    queryKey: vehicleKeys.customerOptions,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('customers', {
        params: {
          query: { page: '1', limit: '100', status: 'active', sort: 'name', order: 'asc' },
        },
      });
      if (error) throw normaliseError(error);
      return data as unknown as VehicleCustomerOptionsResponse;
    },
    enabled,
  });
}

export function useCreateVehicle() {
  const queryClient = useQueryClient();
  return useMutation<Vehicle, ApiError, CreateVehicleInput>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.POST(basePath, {
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: Vehicle }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUpdateVehicle(id: string) {
  const queryClient = useQueryClient();
  return useMutation<Vehicle, ApiError, { input: UpdateVehicleInput }>({
    mutationFn: async ({ input }) => {
      const { data, error } = await apiClient.PATCH(`${basePath}/{id}`, {
        params: { path: { id } },
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: Vehicle }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
      queryClient.invalidateQueries({ queryKey: vehicleKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useDeleteVehicle() {
  const queryClient = useQueryClient();
  return useMutation<{ deleted: boolean }, ApiError, string>({
    mutationFn: async (id) => {
      const { data, error } = await apiClient.DELETE(`${basePath}/{id}`, {
        params: { path: { id } },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: { deleted: boolean } }).data;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
      queryClient.invalidateQueries({ queryKey: vehicleKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useVehiclePhoto() {
  const queryClient = useQueryClient();
  return useMutation<Vehicle, ApiError, { id: string; file: File }>({
    mutationFn: async ({ id, file }) => {
      const formData = new FormData();
      formData.append('photo', file);

      const { data, error } = await apiClient.POST(`${basePath}/{id}/photo`, {
        params: { path: { id } },
        body: formData as unknown as Record<string, never>,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: Vehicle }).data;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
      queryClient.invalidateQueries({ queryKey: vehicleKeys.detail(id) });
    },
  });
}
