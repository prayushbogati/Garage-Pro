export const serviceHistoryKeys = {
  all: ['service-history'] as const,
  list: (params?: Record<string, string>) => [...serviceHistoryKeys.all, 'list', params] as const,
  completedStats: ['service-history', 'completed-stats'] as const,
  vehicles: ['service-history', 'vehicles'] as const,
  billingSummary: ['service-history', 'billing-summary'] as const,
} as const;
