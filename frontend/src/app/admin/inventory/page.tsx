'use client';

import { Suspense } from 'react';
import { AdminInventory } from '@/features/inventory/components/admin-inventory';

export default function AdminInventoryPage() {
  return (
    <Suspense fallback={null}>
      <AdminInventory />
    </Suspense>
  );
}
