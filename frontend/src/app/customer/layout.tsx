'use client';

import * as React from 'react';
import { AppShell } from '@/components/shared/app-shell';
import { useLogout } from '@/features/auth/api/use-logout';
import { useCurrentUser } from '@/features/auth/api/use-current-user';
import { NotificationsBell } from '@/features/notifications/components/notifications-bell';
import { RealtimeProvider } from '@/lib/realtime/realtime-provider';

interface CustomerLayoutProps {
  children: React.ReactNode;
}

export default function CustomerLayout({ children }: CustomerLayoutProps) {
  const { logout } = useLogout();
  const { data: currentUser } = useCurrentUser();

  const user = {
    fullName: currentUser?.fullName ?? 'Customer',
    email: currentUser?.email ?? '',
    role: currentUser?.role ?? 'CUSTOMER',
    code: currentUser?.code ?? '',
  };

  return (
    <RealtimeProvider role="CUSTOMER">
      <AppShell
        user={user}
        onSignOut={logout}
        headerActions={<NotificationsBell variant="brand" />}
      >
        {children}
      </AppShell>
    </RealtimeProvider>
  );
}
