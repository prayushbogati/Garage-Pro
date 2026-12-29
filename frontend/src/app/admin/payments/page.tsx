'use client';

import { Suspense } from 'react';
import { AdminPayments } from '@/features/payments/components/admin-payments';

export default function AdminPaymentsPage() {
  return (
    <Suspense fallback={null}>
      <AdminPayments />
    </Suspense>
  );
}
