'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { notificationKeys } from './queries';
import {
  NOTIFICATIONS_PAGE_SIZE,
  UNREAD_SCAN_LIMIT,
  countUnread,
  type NotificationItem,
  type NotificationListResponse,
} from '../schemas/notification';

export interface UseNotificationsOptions {
  limit?: number;
  page?: number;
  enabled?: boolean;
}

/** Paginated notifications for the current user (`GET /notifications`). */
export function useNotifications({
  limit = NOTIFICATIONS_PAGE_SIZE,
  page = 1,
  enabled = true,
}: UseNotificationsOptions = {}) {
  return useQuery<NotificationListResponse, ApiError>({
    queryKey: notificationKeys.list({ page: String(page), limit: String(limit) }),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('notifications', {
        params: { query: { page, limit } },
      });
      if (error) throw normaliseError(error);
      return data as unknown as NotificationListResponse;
    },
    enabled,
    staleTime: 15_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export interface UnreadNotificationSummary {
  count: number;
  /** True when the backend has more rows than the unread scan window (count is a floor). */
  capped: boolean;
}

/**
 * Unread count for the bell indicator. The backend exposes no unread filter/count endpoint,
 * so this scans up to the maximum page size (100) and counts rows with `readAt === null`.
 */
export function useUnreadNotificationCount() {
  return useQuery<UnreadNotificationSummary, ApiError>({
    queryKey: notificationKeys.unreadCount,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('notifications', {
        params: { query: { page: 1, limit: UNREAD_SCAN_LIMIT } },
      });
      if (error) throw normaliseError(error);
      const response = data as unknown as NotificationListResponse;
      return {
        count: countUnread(response.data),
        capped: response.meta.total > UNREAD_SCAN_LIMIT,
      };
    },
    staleTime: 15_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation<NotificationItem, ApiError, string>({
    mutationFn: async (id) => {
      const { data, error } = await apiClient.PATCH('notifications/{id}/read', {
        params: { path: { id } },
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: NotificationItem }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation<{ updated: boolean }, ApiError, void>({
    mutationFn: async () => {
      const { data, error } = await apiClient.POST('notifications/read-all', {
        body: {},
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: { updated: boolean } }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
