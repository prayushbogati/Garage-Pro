const ALL = ['notifications'] as const;

export const notificationKeys = {
  all: ALL,
  list: (params: Record<string, string>) => [...ALL, 'list', params] as const,
  unreadCount: [...ALL, 'unread-count'] as const,
} as const;
