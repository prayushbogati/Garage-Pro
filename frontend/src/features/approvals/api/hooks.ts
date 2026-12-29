'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { approvalKeys } from './queries';
import type {
  ApprovalActionResult,
  ApprovalsCountResponse,
  ApprovalsListResponse,
  BatchApproveResponse,
} from '../schemas/approval';

/** Pending mechanic sign-ups (`GET /admin/approvals`, optional search). */
export function useApprovals(search = '') {
  const trimmed = search.trim();
  const queryParams = trimmed ? { search: trimmed } : {};

  return useQuery<ApprovalsListResponse, ApiError>({
    queryKey: approvalKeys.list(trimmed),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('admin/approvals', {
        params: { query: queryParams },
      });
      if (error) throw normaliseError(error);
      return data as unknown as ApprovalsListResponse;
    },
  });
}

export function useApprovalsCount() {
  return useQuery<ApprovalsCountResponse, ApiError>({
    queryKey: approvalKeys.count,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('admin/approvals/count', {});
      if (error) throw normaliseError(error);
      return data as unknown as ApprovalsCountResponse;
    },
  });
}

export function useApproveApplicant() {
  const queryClient = useQueryClient();
  return useMutation<ApprovalActionResult, ApiError, string>({
    mutationFn: async (userId) => {
      const { data, error } = await apiClient.POST('admin/approvals/{userId}/approve', {
        params: { path: { userId } },
      });
      if (error) throw normaliseError(error);
      return data as unknown as ApprovalActionResult;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useDeclineApplicant() {
  const queryClient = useQueryClient();
  return useMutation<ApprovalActionResult, ApiError, string>({
    mutationFn: async (userId) => {
      const { data, error } = await apiClient.POST('admin/approvals/{userId}/decline', {
        params: { path: { userId } },
        body: {},
      });
      if (error) throw normaliseError(error);
      return data as unknown as ApprovalActionResult;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useBatchApprove() {
  const queryClient = useQueryClient();
  return useMutation<BatchApproveResponse, ApiError, { all: true }>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.POST('admin/approvals/batch-approve', {
        body: input,
      });
      if (error) throw normaliseError(error);
      return data as unknown as BatchApproveResponse;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
