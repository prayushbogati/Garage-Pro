'use client';

import { Suspense } from 'react';
import { CustomersVendors } from '@/features/customers-vendors/components/customers-vendors';

export default function AdminCustomersPage() {
  return (
    <Suspense fallback={null}>
      <CustomersVendors />
    </Suspense>
  );
}
