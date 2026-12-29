const ALL = ['garage-settings'] as const;

export const settingsKeys = {
  all: ALL,
  garage: [...ALL, 'garage'] as const,
} as const;
