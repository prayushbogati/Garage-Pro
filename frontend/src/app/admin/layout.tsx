'use client';

import { AppShell } from '@/components/shared/app-shell';
import { useLogout } from '@/features/auth/api/use-logout';
import { useCurrentUser } from '@/features/auth/api/use-current-user';
import { NotificationsBell } from '@/features/notifications/components/notifications-bell';
import { RealtimeProvider } from '@/lib/realtime/realtime-provider';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const { logout } = useLogout();
  const { data: currentUser } = useCurrentUser();

  const user = {
    fullName: currentUser?.fullName ?? 'Admin',
    email: currentUser?.email ?? '',
    role: 'ADMIN',
    code: currentUser?.code ?? '',
  };

  return (
    <RealtimeProvider role="ADMIN">
      <AppShell
        user={user}
        onSignOut={logout}
        headerActions={<NotificationsBell variant="light" />}
      >
        {children}
      </AppShell>
    </RealtimeProvider>
  );
}
