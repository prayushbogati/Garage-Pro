'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { mechanicKeys } from './queries';
import type { MechanicDetail, MechanicListParams, MechanicListResponse } from '../schemas/mechanic';

function toQueryParams(params: MechanicListParams): Record<string, string> {
  return {
    page: String(params.page ?? 1),
    limit: String(params.limit ?? 7),
    order: params.order ?? 'desc',
    ...(params.sort ? { sort: params.sort } : {}),
    ...(params.search ? { search: params.search } : {}),
    ...(params.status ? { status: params.status } : {}),
  };
}

export interface MechanicPayload {
  name: string;
  phone: string;
  email: string;
}

export function useMechanics(params: MechanicListParams = {}, enabled = true) {
  const queryParams = toQueryParams(params);
  return useQuery<MechanicListResponse, ApiError>({
    queryKey: mechanicKeys.list(queryParams),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('mechanics', {
        params: { query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as MechanicListResponse;
    },
    enabled,
  });
}

export function useMechanic(id: string) {
  return useQuery<MechanicDetail, ApiError>({
    queryKey: mechanicKeys.detail(id),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('mechanics/{id}', {
        params: { path: { id } },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: MechanicDetail }).data;
    },
    enabled: !!id,
  });
}

export function useCreateMechanic() {
  const queryClient = useQueryClient();
  return useMutation<MechanicDetail, ApiError, MechanicPayload>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.POST('mechanics', { body: input });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: MechanicDetail }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mechanicKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUpdateMechanic(id: string) {
  const queryClient = useQueryClient();
  return useMutation<MechanicDetail, ApiError, MechanicPayload>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.PATCH('mechanics/{id}', {
        params: { path: { id } },
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: MechanicDetail }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mechanicKeys.all });
      queryClient.invalidateQueries({ queryKey: mechanicKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useDeleteMechanic() {
  const queryClient = useQueryClient();
  return useMutation<{ deleted: boolean }, ApiError, string>({
    mutationFn: async (id) => {
      const { data, error } = await apiClient.DELETE('mechanics/{id}', {
        params: { path: { id } },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: { deleted: boolean } }).data;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: mechanicKeys.all });
      queryClient.invalidateQueries({ queryKey: mechanicKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
