'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { mechanicTaskKeys } from './queries';
import type {
  MechanicTask,
  MechanicTaskListResponse,
  UpdateTaskStatusInput,
} from '../schemas/task';

/** Assigned tasks for the signed-in mechanic (`GET /service-requests/mechanic/tasks`). */
export function useMechanicTasks(params: { page?: number; limit?: number } = {}) {
  const resolved = {
    page: params.page ?? 1,
    limit: params.limit ?? 6,
  };
  const queryParams = {
    page: String(resolved.page),
    limit: String(resolved.limit),
  };

  return useQuery<MechanicTaskListResponse, ApiError>({
    queryKey: mechanicTaskKeys.list(queryParams),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('service-requests/mechanic/tasks', {
        params: { query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as MechanicTaskListResponse;
    },
  });
}

/** Updates a mechanic task status (only `IN_PROGRESS` and `COMPLETED` are valid targets). */
export function useUpdateTaskStatus() {
  const queryClient = useQueryClient();

  return useMutation<MechanicTask, ApiError, { id: string; input: UpdateTaskStatusInput }>({
    mutationFn: async ({ id, input }) => {
      const { data, error } = await apiClient.PATCH(`service-requests/${id}/status`, {
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: MechanicTask }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: mechanicTaskKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
