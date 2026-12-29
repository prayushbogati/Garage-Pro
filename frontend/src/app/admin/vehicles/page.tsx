'use client';

import { Suspense } from 'react';
import { AdminVehicles } from '@/features/vehicles/components/admin-vehicles';

export default function AdminVehiclesPage() {
  return (
    <Suspense fallback={null}>
      <AdminVehicles />
    </Suspense>
  );
}
