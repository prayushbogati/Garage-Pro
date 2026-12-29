const ALL = ['inventory'] as const;

export const inventoryKeys = {
  all: ALL,
  list: (params?: Record<string, string>) => [...ALL, 'list', params] as const,
  count: (type: string) => [...ALL, 'count', type] as const,
  movements: (id: string, params?: Record<string, string>) =>
    [...ALL, 'movements', id, params] as const,
} as const;

export const vendorOptionKeys = {
  active: ['inventory', 'vendor-options'] as const,
} as const;
