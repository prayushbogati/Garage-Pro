const ALL = ['service-requests'] as const;

export const serviceRequestKeys = {
  all: ALL,
  list: (params?: Record<string, string>) => [...ALL, 'list', params] as const,
  detail: (id: string) => [...ALL, 'detail', id] as const,
} as const;

export const mechanicAvailabilityKey = ['mechanics', 'availability'] as const;
