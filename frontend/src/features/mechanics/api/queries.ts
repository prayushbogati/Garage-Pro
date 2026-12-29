const ALL = ['mechanics'] as const;

export const mechanicKeys = {
  all: ALL,
  list: (params: Record<string, string>) => [...ALL, 'list', params] as const,
  detail: (id: string) => [...ALL, 'detail', id] as const,
} as const;
