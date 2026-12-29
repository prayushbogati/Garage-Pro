const ALL = ['vehicles'] as const;

export const vehicleKeys = {
  all: ALL,
  list: (params?: Record<string, string>) => [...ALL, 'list', params] as const,
  detail: (id: string) => [...ALL, 'detail', id] as const,
  serviceLog: (id: string) => [...ALL, 'service-log', id] as const,
  stats: [...ALL, 'stats'] as const,
  customerOptions: [...ALL, 'customer-options'] as const,
} as const;
