'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { customerKeys, vendorKeys } from './queries';
import type { CustomerDetail, CustomerListParams, CustomerListResponse } from '../schemas/customer';
import type { VendorListParams, VendorListResponse, VendorRow } from '../schemas/vendor';

function toQueryParams(params: CustomerListParams): Record<string, string> {
  return {
    page: String(params.page ?? 1),
    limit: String(params.limit ?? 5),
    order: params.order ?? 'desc',
    ...(params.sort ? { sort: params.sort } : {}),
    ...(params.search ? { search: params.search } : {}),
    ...(params.status && params.status !== 'all' ? { status: params.status } : {}),
  };
}

export interface CustomerPayload {
  name: string;
  address: string;
  phone: string;
}

export function useCustomers(params: CustomerListParams = {}, enabled = true) {
  const queryParams = toQueryParams(params);
  return useQuery<CustomerListResponse, ApiError>({
    queryKey: customerKeys.list(queryParams),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('customers', {
        params: { query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as CustomerListResponse;
    },
    enabled,
  });
}

export function useCustomer(id: string) {
  return useQuery<CustomerDetail, ApiError>({
    queryKey: customerKeys.detail(id),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('customers/{id}', {
        params: { path: { id } },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: CustomerDetail }).data;
    },
    enabled: !!id,
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation<CustomerDetail, ApiError, CustomerPayload>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.POST('customers', { body: input });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: CustomerDetail }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUpdateCustomer(id: string) {
  const queryClient = useQueryClient();
  return useMutation<CustomerDetail, ApiError, CustomerPayload>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.PATCH('customers/{id}', {
        params: { path: { id } },
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: CustomerDetail }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
      queryClient.invalidateQueries({ queryKey: customerKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useDeleteCustomer() {
  const queryClient = useQueryClient();
  return useMutation<{ deleted: boolean }, ApiError, string>({
    mutationFn: async (id) => {
      const { data, error } = await apiClient.DELETE('customers/{id}', {
        params: { path: { id } },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: { deleted: boolean } }).data;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
      queryClient.invalidateQueries({ queryKey: customerKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

function toVendorQueryParams(params: VendorListParams): Record<string, string> {
  return {
    page: String(params.page ?? 1),
    limit: String(params.limit ?? 5),
    order: params.order ?? 'desc',
    ...(params.sort ? { sort: params.sort } : {}),
    ...(params.search ? { search: params.search } : {}),
    ...(params.status && params.status !== 'all' ? { status: params.status } : {}),
  };
}

export interface VendorPayload {
  name: string;
  address: string;
  phone: string;
}

export function useVendors(params: VendorListParams = {}, enabled = true) {
  const queryParams = toVendorQueryParams(params);
  return useQuery<VendorListResponse, ApiError>({
    queryKey: vendorKeys.list(queryParams),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('vendors', {
        params: { query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as VendorListResponse;
    },
    enabled,
  });
}

export function useCreateVendor() {
  const queryClient = useQueryClient();
  return useMutation<VendorRow, ApiError, VendorPayload>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.POST('vendors', { body: input });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: VendorRow }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: vendorKeys.all });
    },
  });
}

export function useUpdateVendor(id: string) {
  const queryClient = useQueryClient();
  return useMutation<VendorRow, ApiError, VendorPayload>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.PATCH('vendors/{id}', {
        params: { path: { id } },
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: VendorRow }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: vendorKeys.all });
      queryClient.invalidateQueries({ queryKey: vendorKeys.detail(id) });
    },
  });
}

export function useDeleteVendor() {
  const queryClient = useQueryClient();
  return useMutation<{ deleted: boolean }, ApiError, string>({
    mutationFn: async (id) => {
      const { data, error } = await apiClient.DELETE('vendors/{id}', {
        params: { path: { id } },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: { deleted: boolean } }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: vendorKeys.all });
    },
  });
}
