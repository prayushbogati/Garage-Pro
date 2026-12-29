'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { catalogKeys } from './queries';
import type { CatalogItem, CatalogListResponse, CatalogListParams } from '../schemas/catalog';

const basePath = 'catalog';

export function useCatalog(params: Partial<CatalogListParams> = {}) {
  const resolved = {
    page: params.page ?? 1,
    limit: params.limit ?? 8,
    order: params.order ?? 'asc',
    ...(params.search ? { search: params.search } : {}),
    ...(params.sort ? { sort: params.sort } : {}),
    ...(params.type ? { type: params.type } : {}),
  };

  return useQuery<CatalogListResponse, ApiError>({
    queryKey: catalogKeys.list(resolved as unknown as Record<string, string>),
    queryFn: async () => {
      const queryParams = {
        page: String(resolved.page),
        limit: String(resolved.limit),
        order: resolved.order,
        ...(resolved.search ? { search: resolved.search } : {}),
        ...(resolved.sort ? { sort: resolved.sort } : {}),
        ...(resolved.type ? { type: resolved.type } : {}),
      };

      const { data, error } = await apiClient.GET(basePath, {
        params: { query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as CatalogListResponse;
    },
  });
}

export function useCatalogItem(id: string) {
  return useQuery<CatalogItem, ApiError>({
    queryKey: catalogKeys.detail(id),
    queryFn: async () => {
      const { data, error } = await apiClient.GET(`${basePath}/{id}`, {
        params: { path: { id } },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: CatalogItem }).data;
    },
    enabled: !!id,
  });
}
