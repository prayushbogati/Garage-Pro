'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { normaliseError, type ApiError } from '@/lib/api/errors';
import { profileKeys } from './queries';
import { authKeys } from '@/features/auth/api/use-current-user';
import type {
  Profile,
  UpdateProfileInput,
  ChangePasswordInput,
  ChangePasswordResult,
} from '../schemas/profile';

export function useProfile() {
  return useQuery<Profile, ApiError>({
    queryKey: profileKeys.me,
    queryFn: async () => {
      const { data, error } = await apiClient.GET('me/profile', {});
      if (error) throw normaliseError(error);
      return (data as unknown as { data: Profile }).data;
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation<Profile, ApiError, UpdateProfileInput>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.PATCH('me/profile', {
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: Profile }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: profileKeys.me });
      queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();

  return useMutation<ChangePasswordResult, ApiError, ChangePasswordInput>({
    mutationFn: async (input) => {
      const { data, error } = await apiClient.POST('me/change-password', {
        body: input,
      });
      if (error) throw normaliseError(error);
      return (data as unknown as { data: ChangePasswordResult }).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: profileKeys.me });
    },
  });
}
