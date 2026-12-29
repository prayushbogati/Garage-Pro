'use client';

import { useQuery } from '@tanstack/react-query';

export interface CurrentUser {
  id: string;
  code: string;
  role: 'CUSTOMER' | 'MECHANIC' | 'ADMIN';
  status: string;
  fullName: string;
  email: string;
  phone: string | null;
  profileComplete: boolean;
  customer: { id: string; code: string } | null;
  mechanic: { id: string; code: string } | null;
}

export const authKeys = {
  all: ['auth'] as const,
  me: ['auth', 'me'] as const,
};

/**
 * Reads the signed-in user from the BFF session route (`GET /api/auth/me`).
 * The route proxies the backend response `{ data: user }`.
 */
export function useCurrentUser() {
  return useQuery<CurrentUser>({
    queryKey: authKeys.me,
    queryFn: async () => {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
      const json = (await res.json()) as { data?: CurrentUser; error?: { message?: string } };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message ?? 'Unable to load session');
      }
      return json.data;
    },
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}
