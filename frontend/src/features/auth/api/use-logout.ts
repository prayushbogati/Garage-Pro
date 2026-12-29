'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { disconnectSocket } from '@/lib/realtime/socket';

/**
 * Clears the BFF session (POST /api/auth/logout) and returns the user to /login.
 * The BFF owns the httpOnly cookies, so no token ever touches client JS.
 */
export function useLogout(): { logout: () => Promise<void>; pending: boolean } {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const logout = useCallback(async () => {
    if (pending) return;
    setPending(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Best-effort: even if the request fails, send the user back to login.
    } finally {
      disconnectSocket();
      router.replace('/login');
      router.refresh();
    }
  }, [pending, router]);

  return { logout, pending };
}
