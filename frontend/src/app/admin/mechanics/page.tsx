'use client';

import { Suspense } from 'react';
import { AdminMechanics } from '@/features/mechanics/components/admin-mechanics';

export default function AdminMechanicsPage() {
  return (
    <Suspense fallback={null}>
      <AdminMechanics />
    </Suspense>
  );
}
