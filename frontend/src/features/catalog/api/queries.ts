export const catalogKeys = {
  all: ['catalog'] as const,
  list: (params?: Record<string, string>) => [...catalogKeys.all, 'list', params] as const,
  detail: (id: string) => [...catalogKeys.all, 'detail', id] as const,
} as const;
