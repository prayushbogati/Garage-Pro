const ALL = ['customers-vendors'] as const;

export const customerKeys = {
  all: [...ALL, 'customers'] as const,
  list: (params: Record<string, string>) => [...ALL, 'customers', 'list', params] as const,
  detail: (id: string) => [...ALL, 'customers', 'detail', id] as const,
} as const;

export const vendorKeys = {
  all: [...ALL, 'vendors'] as const,
  list: (params: Record<string, string>) => [...ALL, 'vendors', 'list', params] as const,
  detail: (id: string) => [...ALL, 'vendors', 'detail', id] as const,
} as const;
