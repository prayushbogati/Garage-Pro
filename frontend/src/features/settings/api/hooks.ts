'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { settingsKeys } from './queries';
import type { GarageSettings, UpdateGarageSettingsInput } from '../schemas/settings';

export function useGarageSettings() {
  return useQuery<GarageSettings, ApiError>({
    queryKey: settingsKeys.garage,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('settings/garage', {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: GarageSettings }).data;
    },
  });
}

export function useUpdateGarageSettings() {
  const queryClient = useQueryClient();
  return useMutation<GarageSettings, ApiError, UpdateGarageSettingsInput>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.PUT('settings/garage', {
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: GarageSettings }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsKeys.all });
    },
  });
}
