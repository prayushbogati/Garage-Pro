'use client';

import { useCallback, useState } from 'react';

export interface AuthErrorDetail {
  field?: string;
  code?: string;
  message?: string;
}

export interface AuthApiError {
  code?: string;
  message?: string;
  details?: AuthErrorDetail[];
}

export interface AuthRequestResult<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  error?: AuthApiError;
}

function useAuthPost<T>(path: string) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<AuthRequestResult<T> | null>(null);

  const submit = useCallback(
    async (body: unknown): Promise<AuthRequestResult<T>> => {
      setPending(true);
      try {
        const res = await fetch(path, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        let json: { data?: T; error?: AuthApiError } = {};
        try {
          json = (await res.json()) as { data?: T; error?: AuthApiError };
        } catch {
          json = {};
        }

        const next: AuthRequestResult<T> = res.ok
          ? { ok: true, status: res.status, data: json.data }
          : {
              ok: false,
              status: res.status,
              error: json.error ?? { code: 'INTERNAL_ERROR', message: 'Request failed' },
            };

        setResult(next);
        return next;
      } catch {
        const next: AuthRequestResult<T> = {
          ok: false,
          status: 0,
          error: {
            code: 'NETWORK_ERROR',
            message: 'Request failed. Please check your connection and try again.',
          },
        };
        setResult(next);
        return next;
      } finally {
        setPending(false);
      }
    },
    [path]
  );

  return { submit, pending, result };
}

/** POST /api/auth/forgot-password — always succeeds (no user enumeration) for valid emails. */
export function useForgotPassword() {
  return useAuthPost<{ sent?: boolean }>('/api/auth/forgot-password');
}

/** POST /api/auth/reset-password — works for password-reset tokens and invite tokens. */
export function useResetPassword() {
  return useAuthPost<{ reset?: boolean }>('/api/auth/reset-password');
}

export interface CompleteProfilePayload {
  phone: string;
  fullName?: string;
  city?: string;
  streetAddress?: string;
}

export interface CompletedProfile {
  id?: string;
  role?: 'CUSTOMER' | 'MECHANIC' | 'ADMIN';
  profileComplete?: boolean;
}

/** POST /api/auth/complete-profile — BFF proxies with the session cookie. */
export function useCompleteProfile() {
  return useAuthPost<CompletedProfile>('/api/auth/complete-profile');
}
