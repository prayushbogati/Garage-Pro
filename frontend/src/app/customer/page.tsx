'use client';

import * as React from 'react';
import { Suspense } from 'react';
import { CustomerDashboard } from '@/features/dashboard/components/customer-dashboard';

export default function CustomerDashboardPage() {
  return (
    <Suspense fallback={null}>
      <CustomerDashboard />
    </Suspense>
  );
}
