const TASK_ALL = ['mechanic-tasks'] as const;

export const mechanicTaskKeys = {
  all: TASK_ALL,
  list: (params: Record<string, string>) => [...TASK_ALL, 'list', params] as const,
} as const;
