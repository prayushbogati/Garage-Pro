'use client';

import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { serviceRequestKeys } from './queries';
import type {
  CreateServiceRequestInput,
  ServiceRequest,
  ServiceRequestListParams,
  ServiceRequestListResponse,
} from '../schemas/service-request';

const basePath = 'service-requests';

export function useServiceRequests(params: Partial<ServiceRequestListParams> = {}) {
  const resolved: ServiceRequestListParams = {
    page: params.page ?? 1,
    limit: params.limit ?? 10,
    order: params.order ?? 'desc',
    ...(params.search ? { search: params.search } : {}),
    ...(params.sort ? { sort: params.sort } : {}),
    ...(params.status ? { status: params.status } : {}),
  };

  return useQuery<ServiceRequestListResponse, ApiError>({
    queryKey: serviceRequestKeys.list(resolved as unknown as Record<string, string>),
    queryFn: async () => {
      const queryParams = {
        page: String(resolved.page),
        limit: String(resolved.limit),
        order: resolved.order,
        ...(resolved.search ? { search: resolved.search } : {}),
        ...(resolved.sort ? { sort: resolved.sort } : {}),
        ...(resolved.status ? { status: resolved.status } : {}),
      };

      const { data, error } = await apiClient.GET(basePath, {
        params: { query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as ServiceRequestListResponse;
    },
  });
}

export function useCreateServiceRequest() {
  const queryClient = useQueryClient();
  const idempotencyKeyRef = useRef<string | null>(null);

  return useMutation<ServiceRequest, ApiError, CreateServiceRequestInput>({
    mutationFn: async (input) => {
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = crypto.randomUUID();
      }
      const { data, error } = await apiClient.POST(basePath, {
        body: input,
        headers: {
          'Idempotency-Key': idempotencyKeyRef.current,
        },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: ServiceRequest }).data;
    },
    onSuccess: () => {
      idempotencyKeyRef.current = null;
      queryClient.invalidateQueries({ queryKey: serviceRequestKeys.all });
    },
  });
}
