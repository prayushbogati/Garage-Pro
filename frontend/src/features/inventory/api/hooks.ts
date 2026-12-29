'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { inventoryKeys, vendorOptionKeys } from './queries';
import type {
  AdjustStockInput,
  CreateCatalogItemInput,
  InventoryItem,
  InventoryItemType,
  InventoryListResponse,
  ReceiveStockInput,
  StockMovementListResponse,
  UpdateCatalogItemInput,
  VendorOptionResponse,
  WriteOffStockInput,
} from '../schemas/inventory';

const basePath = 'catalog';

export interface InventoryListParams {
  page?: number;
  limit?: number;
  type?: InventoryItemType;
  search?: string;
  sort?: 'name' | 'price' | 'createdAt';
  order?: 'asc' | 'desc';
}

export function useInventoryList(params: InventoryListParams = {}) {
  const queryParams: Record<string, string> = {
    page: String(params.page ?? 1),
    limit: String(params.limit ?? 8),
    order: params.order ?? 'desc',
    sort: params.sort ?? 'createdAt',
    ...(params.type ? { type: params.type } : {}),
    ...(params.search ? { search: params.search } : {}),
  };

  return useQuery<InventoryListResponse, ApiError>({
    queryKey: inventoryKeys.list(queryParams),
    queryFn: async () => {
      const { data, error } = await apiClient.GET(basePath, {
        params: { query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as InventoryListResponse;
    },
  });
}

export function useInventoryCount(type: InventoryItemType) {
  return useQuery<number, ApiError>({
    queryKey: inventoryKeys.count(type),
    queryFn: async () => {
      const { data, error } = await apiClient.GET(basePath, {
        params: { query: { page: '1', limit: '1', type } },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as InventoryListResponse).meta.total;
    },
    staleTime: 60_000,
  });
}

export function useActiveVendorOptions(enabled = true) {
  return useQuery<VendorOptionResponse, ApiError>({
    queryKey: vendorOptionKeys.active,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('vendors', {
        params: {
          query: { page: '1', limit: '100', status: 'active', sort: 'name', order: 'asc' },
        },
      });
      if (error) throw normaliseError(error);
      return data as unknown as VendorOptionResponse;
    },
    enabled,
    staleTime: 60_000,
  });
}

function invalidateInventory(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
  queryClient.invalidateQueries({ queryKey: ['catalog'] });
}

export function useCreateCatalogItem() {
  const queryClient = useQueryClient();
  return useMutation<InventoryItem, ApiError, CreateCatalogItemInput>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.POST(basePath, { body: input });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: InventoryItem }).data;
    },
    onSuccess: () => invalidateInventory(queryClient),
  });
}

export function useUpdateCatalogItem() {
  const queryClient = useQueryClient();
  return useMutation<InventoryItem, ApiError, { id: string; input: UpdateCatalogItemInput }>({
    mutationFn: async ({ id, input }) => {
      const { data, error } = await apiClient.PATCH(`${basePath}/{id}`, {
        params: { path: { id } },
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: InventoryItem }).data;
    },
    onSuccess: () => invalidateInventory(queryClient),
  });
}

export function useDeleteCatalogItem() {
  const queryClient = useQueryClient();
  return useMutation<{ deleted: boolean }, ApiError, string>({
    mutationFn: async (id) => {
      const { data, error } = await apiClient.DELETE(`${basePath}/{id}`, {
        params: { path: { id } },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: { deleted: boolean } }).data;
    },
    onSuccess: () => invalidateInventory(queryClient),
  });
}

export function useCatalogPhoto() {
  const queryClient = useQueryClient();
  return useMutation<InventoryItem, ApiError, { id: string; file: File }>({
    mutationFn: async ({ id, file }) => {
      const formData = new FormData();
      formData.append('photo', file);

      const { data, error } = await apiClient.POST(`${basePath}/{id}/photo`, {
        params: { path: { id } },
        body: formData as unknown as Record<string, never>,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: InventoryItem }).data;
    },
    onSuccess: () => invalidateInventory(queryClient),
  });
}

export function useReceiveStock(id: string) {
  const queryClient = useQueryClient();
  return useMutation<InventoryItem, ApiError, ReceiveStockInput>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.POST(`${basePath}/{id}/stock/receive`, {
        params: { path: { id } },
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: InventoryItem }).data;
    },
    onSuccess: () => invalidateInventory(queryClient),
  });
}

export function useAdjustStock(id: string) {
  const queryClient = useQueryClient();
  return useMutation<InventoryItem, ApiError, AdjustStockInput>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.POST(`${basePath}/{id}/stock/adjust`, {
        params: { path: { id } },
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: InventoryItem }).data;
    },
    onSuccess: () => invalidateInventory(queryClient),
  });
}

export function useWriteOffStock(id: string) {
  const queryClient = useQueryClient();
  return useMutation<InventoryItem, ApiError, WriteOffStockInput>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.POST(`${basePath}/{id}/stock/write-off`, {
        params: { path: { id } },
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: InventoryItem }).data;
    },
    onSuccess: () => invalidateInventory(queryClient),
  });
}

export function useStockMovements(id: string, page: number, limit: number, enabled = true) {
  const queryParams: Record<string, string> = {
    page: String(page),
    limit: String(limit),
  };

  return useQuery<StockMovementListResponse, ApiError>({
    queryKey: inventoryKeys.movements(id, queryParams),
    queryFn: async () => {
      const { data, error } = await apiClient.GET(`${basePath}/{id}/stock/movements`, {
        params: { path: { id }, query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as StockMovementListResponse;
    },
    enabled: enabled && !!id,
  });
}
