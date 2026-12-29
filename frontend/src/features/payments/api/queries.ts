const ALL = ['payments'] as const;

export const paymentKeys = {
  all: ALL,
  list: (params?: Record<string, string>) => [...ALL, 'list', params] as const,
  serviceRequest: (id: string) => [...ALL, 'service-request', id] as const,
  export: (jobId: string | null) => [...ALL, 'export', jobId] as const,
} as const;
