export const invoiceKeys = {
  all: ['invoices'] as const,
  list: (params?: Record<string, string>) => [...invoiceKeys.all, 'list', params] as const,
  detail: (id: string) => [...invoiceKeys.all, 'detail', id] as const,
  summary: ['invoices', 'summary'] as const,
  serviceRequest: (id: string) => [...invoiceKeys.all, 'service-request', id] as const,
} as const;
