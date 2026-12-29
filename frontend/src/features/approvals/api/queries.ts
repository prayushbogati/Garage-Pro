const ALL = ['approvals'] as const;

export const approvalKeys = {
  all: ALL,
  list: (search: string) => [...ALL, 'list', search] as const,
  count: [...ALL, 'count'] as const,
} as const;
