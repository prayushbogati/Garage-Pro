'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import {
  REALTIME_EVENT_NAMES,
  extractRealtimePayload,
  getRealtimeToast,
  invalidationKeysFor,
  type RealtimeEventName,
  type RealtimeRole,
} from './events';
import { connectSocket, disconnectSocket, getSocket } from './socket';

export interface RealtimeProviderProps {
  role: RealtimeRole;
  children: React.ReactNode;
}

/**
 * Opens the authenticated Socket.IO connection for a portal and turns backend events into
 * TanStack Query invalidations (plus a toast for selected events). No cache data is written
 * by hand; the affected screens refetch from the API.
 */
export function RealtimeProvider({ role, children }: RealtimeProviderProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  React.useEffect(() => {
    const socket = getSocket();
    const handlers = new Map<RealtimeEventName, (raw: unknown) => void>();

    REALTIME_EVENT_NAMES.forEach((name) => {
      const handler = (raw: unknown) => {
        for (const key of invalidationKeysFor(name)) {
          void queryClient.invalidateQueries({ queryKey: key });
        }

        const payload = extractRealtimePayload<unknown>(raw);
        if (!payload) return;

        const notice = getRealtimeToast(name, payload, role);
        if (notice) {
          toast({ title: notice.title, description: notice.description });
        }
      };

      handlers.set(name, handler);
      socket.on(name, handler);
    });

    void connectSocket();

    return () => {
      for (const [name, handler] of handlers) {
        socket.off(name, handler);
      }
      disconnectSocket();
    };
  }, [queryClient, role, toast]);

  return <>{children}</>;
}
