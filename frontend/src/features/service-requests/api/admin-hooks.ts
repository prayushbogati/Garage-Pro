'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { mechanicAvailabilityKey, serviceRequestKeys } from './queries';
import type { ServiceRequest } from '../schemas/service-request';
import type {
  CancelServiceRequestInput,
  MechanicAvailability,
  MechanicAvailabilityResponse,
  UpdateServiceRequestStatusInput,
} from '../schemas/admin-service-request';

const basePath = 'service-requests';

export function useMechanicAvailability() {
  return useQuery<MechanicAvailability[], ApiError>({
    queryKey: mechanicAvailabilityKey,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('mechanics/availability', {});
      if (error) throw normaliseError(error);
      return (data as unknown as MechanicAvailabilityResponse).data;
    },
    staleTime: 30_000,
  });
}

function invalidateRequestQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: serviceRequestKeys.all });
  queryClient.invalidateQueries({ queryKey: mechanicAvailabilityKey });
  queryClient.invalidateQueries({ queryKey: ['dashboard'] });
}

export function useApproveServiceRequest() {
  const queryClient = useQueryClient();

  return useMutation<ServiceRequest, ApiError, string>({
    mutationFn: async (id) => {
      const { data, error } = await apiClient.POST(`${basePath}/${id}/approve`, {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: ServiceRequest }).data;
    },
    onSuccess: () => invalidateRequestQueries(queryClient),
  });
}

export function useAssignMechanic() {
  const queryClient = useQueryClient();

  return useMutation<ServiceRequest, ApiError, { id: string; mechanicId: string }>({
    mutationFn: async ({ id, mechanicId }) => {
      const { data, error } = await apiClient.POST(`${basePath}/${id}/assign`, {
        body: { mechanicId },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: ServiceRequest }).data;
    },
    onSuccess: () => invalidateRequestQueries(queryClient),
  });
}

export function useUpdateServiceRequestStatus() {
  const queryClient = useQueryClient();

  return useMutation<
    ServiceRequest,
    ApiError,
    { id: string; input: UpdateServiceRequestStatusInput }
  >({
    mutationFn: async ({ id, input }) => {
      const { data, error } = await apiClient.PATCH(`${basePath}/${id}/status`, {
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: ServiceRequest }).data;
    },
    onSuccess: () => invalidateRequestQueries(queryClient),
  });
}

export function useCancelServiceRequest() {
  const queryClient = useQueryClient();

  return useMutation<ServiceRequest, ApiError, { id: string; input: CancelServiceRequestInput }>({
    mutationFn: async ({ id, input }) => {
      const { data, error } = await apiClient.POST(`${basePath}/${id}/cancel`, {
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: ServiceRequest }).data;
    },
    onSuccess: () => invalidateRequestQueries(queryClient),
  });
}
