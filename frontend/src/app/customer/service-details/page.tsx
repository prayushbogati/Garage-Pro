'use client';

import * as React from 'react';
import { Suspense } from 'react';
import ServiceDetails from '@/features/service-history/components/service-history-table';

export default function ServiceDetailsPage() {
  return (
    <Suspense fallback={null}>
      <ServiceDetails />
    </Suspense>
  );
}
