'use client';

import * as React from 'react';
import { Suspense } from 'react';
import { InvoiceList } from '@/features/invoices/components/invoice-list';

export default function InvoicesPage() {
  return (
    <Suspense fallback={null}>
      <InvoiceList />
    </Suspense>
  );
}
