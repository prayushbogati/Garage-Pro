'use client';

import { Suspense } from 'react';
import { AdminServiceRequests } from '@/features/service-requests/components/admin-service-requests';

export default function AdminServiceRequestsPage() {
  return (
    <Suspense fallback={null}>
      <AdminServiceRequests />
    </Suspense>
  );
}
